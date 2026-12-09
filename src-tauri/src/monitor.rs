//! Platform-agnostic multi-monitor hardware ID matching and overlay coordinate math.
//! Kept pure (no OS/Tauri handle dependencies) so every multi-screen, mixed-DPI,
//! negative-origin, taskbar-offset, and hot-plug fallback case is directly unit-tested.

#[derive(Debug, Clone, PartialEq)]
pub struct DisplayDescriptor {
    /// Stable hardware-backed identifier (e.g. `hw:win:...` or `hw:mac:...`).
    pub hw_id: String,
    /// Legacy 0-based index for backwards compatibility with v0.2.2 configs.
    pub legacy_index: usize,
    /// Clean human-readable label (e.g. `DELL U2720Q` or `DISPLAY1`).
    pub name: String,
    pub is_primary: bool,
    pub scale_factor: f64,
    /// Physical pixel bounds of the entire display.
    pub pos_x: i32,
    pub pos_y: i32,
    pub width: u32,
    pub height: u32,
    /// Physical pixel work area (excluding taskbar / Dock / menu bar).
    pub work_x: i32,
    pub work_y: i32,
    pub work_w: u32,
    pub work_h: u32,
}

impl DisplayDescriptor {
    pub fn logical_size(&self) -> (u32, u32) {
        let scale = if self.scale_factor > 0.0 {
            self.scale_factor
        } else {
            1.0
        };
        (
            (self.width as f64 / scale).round() as u32,
            (self.height as f64 / scale).round() as u32,
        )
    }
}

/// Resolve the target monitor from a preference string:
/// - `"primary"` -> primary monitor (or first)
/// - `"cursor"` -> `cursor_match` index if valid, else primary
/// - `"hw:..."` -> exact hardware ID match, else fallback to primary (hot-plug disconnect safe)
/// - `"<usize>"` -> legacy index match, else fallback to primary
pub fn resolve_monitor<'a>(
    displays: &'a [DisplayDescriptor],
    pref: &str,
    cursor_match: Option<usize>,
) -> Option<&'a DisplayDescriptor> {
    if displays.is_empty() {
        return None;
    }
    let primary = || {
        displays
            .iter()
            .find(|d| d.is_primary)
            .or_else(|| displays.first())
    };
    match pref.trim() {
        "" | "primary" => primary(),
        "cursor" => cursor_match
            .and_then(|i| displays.get(i))
            .or_else(primary),
        hw if hw.starts_with("hw:") => displays
            .iter()
            .find(|d| d.hw_id == hw)
            .or_else(primary),
        idx_str => idx_str
            .parse::<usize>()
            .ok()
            .and_then(|idx| displays.iter().find(|d| d.legacy_index == idx))
            .or_else(primary),
    }
}

/// Find which display contains a point in physical coordinates (Windows) or logical points (macOS).
pub fn find_display_at_point(
    displays: &[DisplayDescriptor],
    x: f64,
    y: f64,
    is_mac: bool,
) -> Option<usize> {
    displays.iter().position(|d| {
        let scale = if is_mac && d.scale_factor > 0.0 {
            d.scale_factor
        } else {
            1.0
        };
        let ox = d.pos_x as f64 / scale;
        let oy = d.pos_y as f64 / scale;
        let w = d.width as f64 / scale;
        let h = d.height as f64 / scale;
        x >= ox && x < ox + w && y >= oy && y < oy + h
    })
}

/// Compute the overlay window top-left position for a given display and dock position.
/// - On macOS (`is_mac = true`), returns global logical points (for `LogicalPosition`).
/// - On Windows (`is_mac = false`), returns physical pixels (for `PhysicalPosition`).
pub fn compute_overlay_pos(
    display: &DisplayDescriptor,
    position: &str,
    overlay_w: f64,
    overlay_h: f64,
    is_mac: bool,
) -> (i32, i32) {
    let scale = if display.scale_factor > 0.0 {
        display.scale_factor
    } else {
        1.0
    };

    if is_mac {
        let ox = display.work_x as f64 / scale;
        let oy = display.work_y as f64 / scale;
        let sw = display.work_w as f64 / scale;
        let sh = display.work_h as f64 / scale;
        let lx = match position {
            "top-left" | "bottom-left" => ox,
            "top-right" | "bottom-right" => ox + sw - overlay_w,
            _ => ox + (sw - overlay_w) / 2.0,
        };
        let ly = if position.starts_with("top-") {
            oy
        } else {
            oy + sh - overlay_h
        };
        (lx.round() as i32, ly.round() as i32)
    } else {
        let w = (overlay_w * scale).round() as i32;
        let h = (overlay_h * scale).round() as i32;
        let sw = display.work_w as i32;
        let sh = display.work_h as i32;
        let ox = display.work_x;
        let oy = display.work_y;
        let x = match position {
            "top-left" | "bottom-left" => ox,
            "top-right" | "bottom-right" => ox + sw - w,
            _ => ox + (sw - w) / 2,
        };
        let y = if position.starts_with("top-") {
            oy
        } else {
            oy + sh - h
        };
        (x, y)
    }
}

/// Normalize a raw Windows monitor device ID or adapter name into a stable `hw:` key.
/// Strips volatile trailing interface GUIDs (e.g. `#{e6f07b5f-...}`) when present.
#[allow(dead_code)]
pub fn format_win_hw_id(device_id: &str, fallback_name: &str) -> String {
    let trimmed = device_id.trim();
    if !trimmed.is_empty() {
        let core = trimmed
            .trim_start_matches(r"\\?\")
            .split("#{")
            .next()
            .unwrap_or(trimmed)
            .trim();
        if !core.is_empty() {
            return format!("hw:win:{core}");
        }
    }
    let clean = fallback_name.trim().trim_start_matches(r"\\.\");
    if !clean.is_empty() {
        format!("hw:win:{clean}")
    } else {
        "hw:win:unknown".to_string()
    }
}

/// Format a macOS CoreGraphics hardware ID from vendor, model, serial, and unit number.
#[allow(dead_code)]
pub fn format_mac_hw_id(vendor: u32, model: u32, serial: u32, unit: u32) -> String {
    if serial != 0 {
        format!("hw:mac:{vendor:04x}-{model:04x}-{serial:08x}")
    } else {
        format!("hw:mac:{vendor:04x}-{model:04x}-u{unit}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_win_dual_displays() -> Vec<DisplayDescriptor> {
        vec![
            // Primary 4K @ 150% on right, bottom taskbar 60px
            DisplayDescriptor {
                hw_id: "hw:win:DISPLAY#DELA123#5&111".into(),
                legacy_index: 0,
                name: "DELL U2720Q".into(),
                is_primary: true,
                scale_factor: 1.5,
                pos_x: 0,
                pos_y: 0,
                width: 3840,
                height: 2160,
                work_x: 0,
                work_y: 0,
                work_w: 3840,
                work_h: 2100,
            },
            // Secondary 1080p @ 100% on left (negative X), top taskbar 40px
            DisplayDescriptor {
                hw_id: "hw:win:DISPLAY#GSM5B08#5&222".into(),
                legacy_index: 1,
                name: "LG UltraGear".into(),
                is_primary: false,
                scale_factor: 1.0,
                pos_x: -1920,
                pos_y: 0,
                width: 1920,
                height: 1080,
                work_x: -1920,
                work_y: 40,
                work_w: 1920,
                work_h: 1040,
            },
        ]
    }

    #[test]
    fn resolve_by_hw_id_survives_reorder() {
        let mut displays = sample_win_dual_displays();
        // Swap order (simulating OS re-enumerating displays after reboot / dock replug)
        displays.swap(0, 1);
        displays[0].legacy_index = 0;
        displays[1].legacy_index = 1;

        let chosen = resolve_monitor(&displays, "hw:win:DISPLAY#GSM5B08#5&222", None).unwrap();
        assert_eq!(chosen.name, "LG UltraGear");
        assert!(!chosen.is_primary);
    }

    #[test]
    fn resolve_disconnected_hw_id_falls_back_to_primary() {
        let displays = vec![sample_win_dual_displays()[0].clone()];
        let chosen = resolve_monitor(&displays, "hw:win:DISPLAY#GSM5B08#5&222", None).unwrap();
        assert!(chosen.is_primary);
        assert_eq!(chosen.name, "DELL U2720Q");
    }

    #[test]
    fn resolve_legacy_index_still_works_and_falls_back() {
        let displays = sample_win_dual_displays();
        assert_eq!(resolve_monitor(&displays, "1", None).unwrap().name, "LG UltraGear");
        assert_eq!(resolve_monitor(&displays, "9", None).unwrap().name, "DELL U2720Q");
    }

    #[test]
    fn resolve_cursor_mode_tracks_active_display() {
        let displays = sample_win_dual_displays();
        assert_eq!(
            resolve_monitor(&displays, "cursor", Some(1)).unwrap().name,
            "LG UltraGear"
        );
        assert_eq!(
            resolve_monitor(&displays, "cursor", None).unwrap().name,
            "DELL U2720Q"
        );
    }

    #[test]
    fn win_mixed_dpi_and_negative_origin_all_six_positions() {
        let displays = sample_win_dual_displays();
        let primary = &displays[0]; // 3840x2100 work area @ 1.5x => overlay 840x480 px
        assert_eq!(compute_overlay_pos(primary, "top-left", 560.0, 320.0, false), (0, 0));
        assert_eq!(compute_overlay_pos(primary, "top-center", 560.0, 320.0, false), (1500, 0));
        assert_eq!(compute_overlay_pos(primary, "top-right", 560.0, 320.0, false), (3000, 0));
        assert_eq!(compute_overlay_pos(primary, "bottom-left", 560.0, 320.0, false), (0, 1620));
        assert_eq!(compute_overlay_pos(primary, "bottom-center", 560.0, 320.0, false), (1500, 1620));
        assert_eq!(compute_overlay_pos(primary, "bottom-right", 560.0, 320.0, false), (3000, 1620));

        let left = &displays[1]; // (-1920, 40) 1920x1040 @ 1.0x => overlay 560x320 px
        assert_eq!(compute_overlay_pos(left, "top-left", 560.0, 320.0, false), (-1920, 40));
        assert_eq!(compute_overlay_pos(left, "top-center", 560.0, 320.0, false), (-1240, 40));
        assert_eq!(compute_overlay_pos(left, "top-right", 560.0, 320.0, false), (-560, 40));
        assert_eq!(compute_overlay_pos(left, "bottom-center", 560.0, 320.0, false), (-1240, 760));
    }

    #[test]
    fn mac_mixed_dpi_retina_and_external_display() {
        // Built-in Retina 2x (logical 1512x982, menu bar 38pt, dock 70pt)
        let retina = DisplayDescriptor {
            hw_id: format_mac_hw_id(0x0610, 0xa042, 0, 0),
            legacy_index: 0,
            name: "Built-in Retina Display".into(),
            is_primary: true,
            scale_factor: 2.0,
            pos_x: 0,
            pos_y: 0,
            width: 3024,
            height: 1964,
            work_x: 0,
            work_y: 76,   // 38pt * 2
            work_w: 3024, // 1512pt * 2
            work_h: 1748, // 874pt * 2
        };
        // External 1x monitor placed above Retina (negative Y)
        let ext = DisplayDescriptor {
            hw_id: format_mac_hw_id(0x10ac, 0xd0f1, 0x12345678, 1),
            legacy_index: 1,
            name: "DELL U2720Q".into(),
            is_primary: false,
            scale_factor: 1.0,
            pos_x: -200,
            pos_y: -1080,
            width: 1920,
            height: 1080,
            work_x: -200,
            work_y: -1055, // 25pt menu bar
            work_w: 1920,
            work_h: 1055,
        };

        assert_eq!(retina.hw_id, "hw:mac:0610-a042-u0");
        assert_eq!(ext.hw_id, "hw:mac:10ac-d0f1-12345678");
        assert_eq!(compute_overlay_pos(&retina, "top-center", 560.0, 320.0, true), (476, 38));
        assert_eq!(compute_overlay_pos(&retina, "bottom-center", 560.0, 320.0, true), (476, 592));
        assert_eq!(compute_overlay_pos(&ext, "top-left", 560.0, 320.0, true), (-200, -1055));
        assert_eq!(compute_overlay_pos(&ext, "bottom-right", 560.0, 320.0, true), (1160, -320));
    }

    #[test]
    fn find_display_at_point_handles_negative_coordinates() {
        let displays = sample_win_dual_displays();
        assert_eq!(find_display_at_point(&displays, -100.0, 500.0, false), Some(1));
        assert_eq!(find_display_at_point(&displays, 100.0, 500.0, false), Some(0));
        assert_eq!(find_display_at_point(&displays, 5000.0, 500.0, false), None);
    }

    #[test]
    fn format_win_hw_id_strips_volatile_interface_guid() {
        let raw = r"\\?\DISPLAY#DELA123#5&3a8c12f&0&UID4352#{e6f07b5f-ee97-4a90-b076-33f57bf4eaa7}";
        assert_eq!(
            format_win_hw_id(raw, r"\\.\DISPLAY1"),
            "hw:win:DISPLAY#DELA123#5&3a8c12f&0&UID4352"
        );
        assert_eq!(format_win_hw_id("", r"\\.\DISPLAY2"), "hw:win:DISPLAY2");
    }
}
