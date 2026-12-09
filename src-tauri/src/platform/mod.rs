use crate::keys::{KeyPressEvent, MouseMoveBatch, MOUSE_FN1, MOUSE_FN2};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::sync::{OnceLock, RwLock};

#[cfg(windows)]
mod win;

#[cfg(target_os = "macos")]
mod mac;

pub(crate) fn fnv1a_64(bytes: &[u8]) -> u64 {
    let mut h: u64 = 0xcbf29ce484222325;
    for &b in bytes {
        h ^= b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    h
}

pub(crate) fn vendor_name(vid: &str) -> Option<&'static str> {
    match vid {
        "046D" => Some("Logitech"),
        "05AC" => Some("Apple"),
        "045E" => Some("Microsoft"),
        "1532" => Some("Razer"),
        "1038" => Some("SteelSeries"),
        "046E" => Some("Behavior Tech"),
        "04D9" => Some("Holtek / SANWA"),
        "258A" => Some("SINO WEALTH"),
        "3434" => Some("Keychron"),
        "0C45" => Some("Microdia"),
        "04F3" => Some("Elan"),
        "093A" => Some("PixArt"),
        "1B1C" => Some("Corsair"),
        "04D8" => Some("Microchip"),
        "248A" => Some("Maxxter"),
        "2DC8" => Some("8BitDo"),
        "320F" => Some("Wooting"),
        "054C" => Some("Sony"),
        "17EF" => Some("Lenovo"),
        "413C" => Some("Dell"),
        "03F0" => Some("HP"),
        "0B05" => Some("ASUS"),
        _ => None,
    }
}

pub fn start_listener<F, M>(on_key: F, on_mouse_move: M)
where
    F: Fn(KeyPressEvent) + Send + Sync + 'static,
    M: Fn(MouseMoveBatch) + Send + Sync + 'static,
{
    #[cfg(windows)]
    win::start_listener(on_key, on_mouse_move);

    #[cfg(target_os = "macos")]
    mac::start_listener(on_key, on_mouse_move);

    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = (on_key, on_mouse_move);
    }
}

pub fn has_input_permission() -> bool {
    #[cfg(target_os = "macos")]
    {
        mac::has_input_permission()
    }
    #[cfg(not(target_os = "macos"))]
    {
        true
    }
}

pub fn open_permission_settings() {
    #[cfg(target_os = "macos")]
    {
        mac::open_permission_settings();
    }
}

/// Resolve stable hardware ID and friendly display name for a Tauri monitor.
pub fn hardware_display_id(
    raw_name: &str,
    pos_x: i32,
    pos_y: i32,
    scale_factor: f64,
    idx: usize,
) -> (String, String) {
    #[cfg(windows)]
    {
        let _ = (pos_x, pos_y, scale_factor);
        win::hardware_display_id(raw_name, idx)
    }
    #[cfg(target_os = "macos")]
    {
        mac::hardware_display_id(raw_name, pos_x, pos_y, scale_factor, idx)
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = (pos_x, pos_y, scale_factor);
        let clean = raw_name.trim();
        let name = if clean.is_empty() {
            format!("显示器 {}", idx + 1)
        } else {
            clean.to_string()
        };
        (format!("hw:generic:{idx}"), name)
    }
}

/// Apply platform-native overlay window attributes (click-through, non-activating, fullscreen space persistence).
pub fn configure_overlay_window(win: &tauri::WebviewWindow, always_on_fullscreen: bool) {
    #[cfg(windows)]
    win::configure_overlay_window(win, always_on_fullscreen);

    #[cfg(target_os = "macos")]
    mac::configure_overlay_window(win, always_on_fullscreen);

    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = (win, always_on_fullscreen);
    }
}

/// Re-assert topmost z-order on Windows when a borderless fullscreen app may have covered the overlay.
pub fn reinforce_overlay_topmost(win: &tauri::WebviewWindow) {
    #[cfg(windows)]
    win::reinforce_overlay_topmost(win);

    #[cfg(not(windows))]
    {
        let _ = win;
    }
}

/// Start background focus-event password detector (Windows) — 0% idle CPU via SetWinEventHook.
pub fn start_password_guard() {
    #[cfg(windows)]
    win::start_password_guard();
}

/// Enable or disable active password-field detection (skips COM queries when OSD or privacy guard is off).
pub fn set_password_guard_enabled(enabled: bool) {
    #[cfg(windows)]
    win::set_password_guard_enabled(enabled);

    #[cfg(not(windows))]
    {
        let _ = enabled;
    }
}

pub fn set_track_path_enabled(enabled: bool) {
    #[cfg(windows)]
    win::set_track_path_enabled(enabled);

    #[cfg(target_os = "macos")]
    mac::set_track_path_enabled(enabled);

    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = enabled;
    }
}

/// Returns true if the currently focused input control is a password / secure input field.
pub fn is_password_input_active() -> bool {
    #[cfg(windows)]
    {
        win::is_password_input_active()
    }
    #[cfg(target_os = "macos")]
    {
        mac::is_password_input_active()
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        false
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DeviceProtocolRule {
    #[serde(default)]
    pub vid_pid: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub hidpp_cids: HashMap<String, u16>,
    #[serde(default)]
    pub mouse_buttons: HashMap<String, u16>,
}

#[derive(Debug, Clone, Default)]
struct ParsedDeviceRule {
    hidpp_cids: HashMap<u16, u16>,
    mouse_buttons: HashMap<i64, u16>,
}

#[derive(Debug, Clone)]
pub struct DeviceRuleTable {
    by_vid_pid: HashMap<String, ParsedDeviceRule>,
    wildcard: ParsedDeviceRule,
}

impl Default for DeviceRuleTable {
    fn default() -> Self {
        let mut wildcard = ParsedDeviceRule::default();
        // Built-in defaults for Logitech HID++ 2.0 diverted buttons & standard extra buttons
        wildcard.hidpp_cids.insert(0x01A0, MOUSE_FN1); // Actions Ring / Smart button
        wildcard.hidpp_cids.insert(0x00C3, MOUSE_FN2); // Gesture button
        wildcard.hidpp_cids.insert(0x00C4, MOUSE_FN2); // Mode-Shift button
        wildcard.mouse_buttons.insert(5, MOUSE_FN1);
        wildcard.mouse_buttons.insert(6, MOUSE_FN2);
        Self {
            by_vid_pid: HashMap::new(),
            wildcard,
        }
    }
}

impl DeviceRuleTable {
    fn apply_rule(&mut self, rule: DeviceProtocolRule) {
        let key = rule.vid_pid.trim().to_ascii_uppercase();
        let target = if key.is_empty() || key == "*" {
            &mut self.wildcard
        } else {
            self.by_vid_pid.entry(key).or_default()
        };
        for (raw_cid, vk) in rule.hidpp_cids {
            let clean = raw_cid.trim().trim_start_matches("0x").trim_start_matches("0X");
            if let Ok(cid) = u16::from_str_radix(clean, 16) {
                target.hidpp_cids.insert(cid, vk);
            }
        }
        for (raw_btn, vk) in rule.mouse_buttons {
            if let Ok(btn) = raw_btn.trim().parse::<i64>() {
                target.mouse_buttons.insert(btn, vk);
            }
        }
    }

    pub fn from_dir(dir: &Path) -> Self {
        let mut table = Self::default();
        let Ok(entries) = fs::read_dir(dir) else {
            return table;
        };
        let mut paths: Vec<_> = entries
            .filter_map(|e| e.ok().map(|x| x.path()))
            .filter(|p| p.extension().and_then(|s| s.to_str()).map(|s| s.eq_ignore_ascii_case("json")).unwrap_or(false))
            .collect();
        paths.sort();
        for path in paths {
            let Ok(raw) = fs::read_to_string(&path) else { continue };
            let trimmed = raw.trim();
            if trimmed.starts_with('[') {
                if let Ok(list) = serde_json::from_str::<Vec<DeviceProtocolRule>>(trimmed) {
                    for r in list {
                        table.apply_rule(r);
                    }
                }
            } else if let Ok(rule) = serde_json::from_str::<DeviceProtocolRule>(trimmed) {
                table.apply_rule(rule);
            }
        }
        table
    }

    pub fn lookup_hidpp_cid(&self, vid_pid: &str, cid: u16) -> Option<u16> {
        let key = vid_pid.trim().to_ascii_uppercase();
        if !key.is_empty() {
            if let Some(r) = self.by_vid_pid.get(&key) {
                if let Some(&vk) = r.hidpp_cids.get(&cid) {
                    return Some(vk);
                }
            }
        }
        self.wildcard.hidpp_cids.get(&cid).copied()
    }

    pub fn lookup_extra_mouse_btn(&self, vid_pid: &str, btn: i64) -> Option<u16> {
        let key = vid_pid.trim().to_ascii_uppercase();
        if !key.is_empty() {
            if let Some(r) = self.by_vid_pid.get(&key) {
                if let Some(&vk) = r.mouse_buttons.get(&btn) {
                    return Some(vk);
                }
            }
        }
        self.wildcard.mouse_buttons.get(&btn).copied()
    }
}

static DEVICE_RULES: OnceLock<RwLock<DeviceRuleTable>> = OnceLock::new();

fn rules_lock() -> &'static RwLock<DeviceRuleTable> {
    DEVICE_RULES.get_or_init(|| RwLock::new(DeviceRuleTable::default()))
}

pub fn load_device_rules(dir: &Path) {
    let table = DeviceRuleTable::from_dir(dir);
    if let Ok(mut guard) = rules_lock().write() {
        *guard = table;
    }
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub(crate) fn lookup_hidpp_cid(vid_pid: &str, cid: u16) -> Option<u16> {
    rules_lock()
        .read()
        .ok()
        .and_then(|g| g.lookup_hidpp_cid(vid_pid, cid))
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub(crate) fn lookup_extra_mouse_btn(vid_pid: &str, btn: i64) -> Option<u16> {
    rules_lock()
        .read()
        .ok()
        .and_then(|g| g.lookup_extra_mouse_btn(vid_pid, btn))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn device_rules_load_from_json_and_override_by_vid_pid() {
        let dir = std::env::temp_dir().join("keytrace_test_device_rules");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        fs::write(
            dir.join("logitech.json"),
            r#"{
              "vid_pid": "046D:B042",
              "name": "MX Master 4",
              "hidpp_cids": { "0x01A0": 1012, "00D0": 1011 },
              "mouse_buttons": { "7": 1011 }
            }"#,
        )
        .unwrap();

        let table = DeviceRuleTable::from_dir(&dir);
        assert_eq!(table.lookup_hidpp_cid("046D:B042", 0x01A0), Some(1012));
        assert_eq!(table.lookup_hidpp_cid("046D:B042", 0x00D0), Some(1011));
        assert_eq!(table.lookup_hidpp_cid("046D:B034", 0x01A0), Some(1011)); // fallback to wildcard
        assert_eq!(table.lookup_extra_mouse_btn("046D:B042", 7), Some(1011));
        assert_eq!(table.lookup_extra_mouse_btn("046D:B042", 5), Some(1011)); // wildcard fallback

        let _ = fs::remove_dir_all(&dir);
    }
}
