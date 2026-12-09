use crate::keys::{KeyPressEvent, MouseMoveBatch};

#[cfg(windows)]
mod win;

#[cfg(target_os = "macos")]
mod mac;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;

type ProbeCallback = Box<dyn Fn(String) + Send + Sync>;
static PROBE_ENABLED: AtomicBool = AtomicBool::new(false);
static PROBE_CB: OnceLock<ProbeCallback> = OnceLock::new();

pub fn set_probe_callback<F>(cb: F)
where
    F: Fn(String) + Send + Sync + 'static,
{
    let _ = PROBE_CB.set(Box::new(cb));
}

pub fn set_input_probe_enabled(enabled: bool) {
    PROBE_ENABLED.store(enabled, Ordering::Relaxed);
}

pub(crate) fn is_input_probe_enabled() -> bool {
    PROBE_ENABLED.load(Ordering::Relaxed)
}

pub(crate) fn emit_probe(line: String) {
    if PROBE_ENABLED.load(Ordering::Relaxed) {
        if let Some(cb) = PROBE_CB.get() {
            cb(line);
        }
    }
}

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
