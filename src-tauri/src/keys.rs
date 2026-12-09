use serde::{Deserialize, Serialize};

pub const MOUSE_LEFT: u16 = 1001;
pub const MOUSE_RIGHT: u16 = 1002;
pub const MOUSE_MIDDLE: u16 = 1003;
pub const MOUSE_X1: u16 = 1004;
pub const MOUSE_X2: u16 = 1005;
pub const MOUSE_WHEEL_UP: u16 = 1006;
pub const MOUSE_WHEEL_DOWN: u16 = 1007;
// Reserved for upcoming horizontal scroll & trackball roll statistics
#[allow(dead_code)]
pub const MOUSE_HWHEEL_LEFT: u16 = 1008;
#[allow(dead_code)]
pub const MOUSE_HWHEEL_RIGHT: u16 = 1009;
#[allow(dead_code)]
pub const MOUSE_TRACKBALL_ROLL: u16 = 1010;
pub const MOUSE_FN1: u16 = 1011;
pub const MOUSE_FN2: u16 = 1012;

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct Modifiers {
    pub ctrl: bool,
    pub alt: bool,
    pub shift: bool,
    pub meta: bool,
}

impl Modifiers {
    pub fn has_shortcut_mod(&self) -> bool {
        self.ctrl || self.alt || self.meta
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct InputDeviceMeta {
    pub id: String,      // anonymous deterministic hash e.g. "ms_8b31d70a" / "kb_4f2a9c1e"
    pub kind: String,    // "keyboard" | "mouse"
    pub name: String,    // friendly vendor/model hint
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub vid_pid: String, // e.g. "046D:C548"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrackSample {
    pub monitor_id: String,
    pub monitor_name: String,
    pub width: u32,
    pub height: u32,
    pub u: u16,     // 0..=1000 normalized X inside monitor
    pub v: u16,     // 0..=1000 normalized Y inside monitor
    pub dt_ms: u16, // ms since previous sample (clamped 0..=60000)
}

#[derive(Debug, Clone)]
pub struct MouseMoveBatch {
    pub device: Option<InputDeviceMeta>,
    pub dist_dp: u64,
    pub raw_dist: u64,
    pub samples: Vec<TrackSample>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyPressEvent {
    pub vk: u16,
    pub label: String,
    pub is_modifier: bool,
    pub is_mouse: bool,
    #[serde(default)]
    pub tap_only: bool,
    pub modifiers: Modifiers,
    pub is_mac: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub device: Option<InputDeviceMeta>,
}

/// Tracks standalone modifier taps so `Ctrl+C` does not emit a stray `Ctrl`,
/// while tapping/double-tapping `Ctrl` or `Shift` alone emits on release.
#[derive(Debug, Default)]
pub struct ModifierTapTracker {
    candidate: Option<u16>,
}

impl ModifierTapTracker {
    pub fn on_key_down(&mut self, vk: u16, is_mod: bool, active_key_count: usize) {
        if is_mod && active_key_count == 1 {
            self.candidate = Some(vk);
        } else {
            self.candidate = None;
        }
    }

    pub fn on_mouse_down(&mut self) {
        self.candidate = None;
    }

    pub fn on_key_up(&mut self, vk: u16) -> Option<u16> {
        if self.candidate == Some(vk) {
            self.candidate = None;
            Some(vk)
        } else {
            if is_modifier_vk(vk) {
                self.candidate = None;
            }
            None
        }
    }
}

pub fn is_mouse_vk(vk: u16) -> bool {
    (MOUSE_LEFT..=MOUSE_FN2).contains(&vk)
}

pub fn is_modifier_vk(vk: u16) -> bool {
    matches!(vk, 0xA0..=0xA5 | 0x5B | 0x5C | 0x10 | 0x11 | 0x12)
}

pub fn is_standalone_action_vk(vk: u16) -> bool {
    matches!(vk, 0x1B | 0x70..=0x7B) // Esc, F1-F12
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ShortcutSpec {
    pub ctrl: bool,
    pub alt: bool,
    pub shift: bool,
    pub meta: bool,
    pub vk: u16,
}

fn parse_key_token(token: &str) -> Option<u16> {
    let t = token.trim().to_ascii_uppercase();
    if t.len() == 1 {
        let b = t.as_bytes()[0];
        if b.is_ascii_uppercase() || b.is_ascii_digit() {
            return Some(b as u16);
        }
    }
    if let Some(rest) = t.strip_prefix('F') {
        if let Ok(n) = rest.parse::<u16>() {
            if (1..=12).contains(&n) {
                return Some(0x6F + n);
            }
        }
    }
    match t.as_str() {
        "SPACE" => Some(0x20),
        "ENTER" | "RETURN" => Some(0x0D),
        "TAB" => Some(0x09),
        "ESC" | "ESCAPE" => Some(0x1B),
        "BACKSPACE" => Some(0x08),
        "DELETE" | "DEL" => Some(0x2E),
        "INSERT" | "INS" => Some(0x2D),
        "HOME" => Some(0x24),
        "END" => Some(0x23),
        "PAGEUP" | "PGUP" => Some(0x21),
        "PAGEDOWN" | "PGDN" => Some(0x22),
        "UP" | "ARROWUP" => Some(0x26),
        "DOWN" | "ARROWDOWN" => Some(0x28),
        "LEFT" | "ARROWLEFT" => Some(0x25),
        "RIGHT" | "ARROWRIGHT" => Some(0x27),
        "MINUS" | "-" => Some(0xBD),
        "EQUAL" | "=" => Some(0xBB),
        "BRACKETLEFT" | "[" => Some(0xDB),
        "BRACKETRIGHT" | "]" => Some(0xDD),
        "BACKSLASH" | "\\" => Some(0xDC),
        "SEMICOLON" | ";" => Some(0xBA),
        "QUOTE" | "'" => Some(0xDE),
        "COMMA" | "," => Some(0xBC),
        "PERIOD" | "." => Some(0xBE),
        "SLASH" | "/" => Some(0xBF),
        "BACKQUOTE" | "`" => Some(0xC0),
        _ => None,
    }
}

fn vk_to_canonical_token(vk: u16) -> Option<String> {
    match vk {
        0x30..=0x39 | 0x41..=0x5A => Some(((vk as u8) as char).to_string()),
        0x70..=0x7B => Some(format!("F{}", vk - 0x6F)),
        0x20 => Some("Space".into()),
        0x0D => Some("Enter".into()),
        0x09 => Some("Tab".into()),
        0x1B => Some("Esc".into()),
        0x08 => Some("Backspace".into()),
        0x2E => Some("Del".into()),
        0x2D => Some("Ins".into()),
        0x24 => Some("Home".into()),
        0x23 => Some("End".into()),
        0x21 => Some("PgUp".into()),
        0x22 => Some("PgDn".into()),
        0x26 => Some("Up".into()),
        0x28 => Some("Down".into()),
        0x25 => Some("Left".into()),
        0x27 => Some("Right".into()),
        0xBD => Some("-".into()),
        0xBB => Some("=".into()),
        0xDB => Some("[".into()),
        0xDD => Some("]".into()),
        0xDC => Some("\\".into()),
        0xBA => Some(";".into()),
        0xDE => Some("'".into()),
        0xBC => Some(",".into()),
        0xBE => Some(".".into()),
        0xBF => Some("/".into()),
        0xC0 => Some("`".into()),
        _ => None,
    }
}

impl ShortcutSpec {
    /// Parse a shortcut string such as `"Ctrl+Alt+O"` or `"F9"`.
    /// Requires at least one modifier unless the key is an F1-F12 function key,
    /// preventing accidental binding of normal typing keys.
    pub fn parse(raw: &str) -> Option<Self> {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            return None;
        }
        let mut ctrl = false;
        let mut alt = false;
        let mut shift = false;
        let mut meta = false;
        let mut key_vk: Option<u16> = None;

        for part in trimmed.split('+') {
            let p = part.trim();
            if p.is_empty() {
                continue;
            }
            match p.to_ascii_lowercase().as_str() {
                "ctrl" | "control" | "⌃" => ctrl = true,
                "alt" | "option" | "opt" | "⌥" => alt = true,
                "shift" | "⇧" => shift = true,
                "meta" | "cmd" | "command" | "win" | "super" | "⌘" => meta = true,
                _ => {
                    if key_vk.is_some() {
                        return None;
                    }
                    key_vk = parse_key_token(p);
                    key_vk?;
                }
            }
        }

        let vk = key_vk?;
        let is_fn_key = (0x70..=0x7B).contains(&vk);
        if !(ctrl || alt || meta || (shift && is_fn_key) || is_fn_key) {
            return None;
        }
        Some(Self {
            ctrl,
            alt,
            shift,
            meta,
            vk,
        })
    }

    pub fn format_canonical(&self) -> String {
        let mut parts: Vec<String> = Vec::with_capacity(5);
        if self.ctrl {
            parts.push("Ctrl".into());
        }
        if self.alt {
            parts.push("Alt".into());
        }
        if self.shift {
            parts.push("Shift".into());
        }
        if self.meta {
            parts.push("Meta".into());
        }
        if let Some(k) = vk_to_canonical_token(self.vk) {
            parts.push(k);
        }
        parts.join("+")
    }

    pub fn matches(&self, ev: &KeyPressEvent) -> bool {
        if ev.is_mouse || ev.is_modifier || ev.tap_only {
            return false;
        }
        ev.vk == self.vk
            && ev.modifiers.ctrl == self.ctrl
            && ev.modifiers.alt == self.alt
            && ev.modifiers.shift == self.shift
            && ev.modifiers.meta == self.meta
    }
}

pub fn normalize_shortcut_str(raw: &str) -> Option<String> {
    ShortcutSpec::parse(raw).map(|s| s.format_canonical())
}

pub fn vk_to_osd_label(vk: u16, is_mac: bool) -> String {
    match vk {
        MOUSE_LEFT => "左键".into(),
        MOUSE_RIGHT => "右键".into(),
        MOUSE_MIDDLE => "中键".into(),
        MOUSE_X1 => "侧键1".into(),
        MOUSE_X2 => "侧键2".into(),
        MOUSE_WHEEL_UP => "滚轮↑".into(),
        MOUSE_WHEEL_DOWN => "滚轮↓".into(),
        MOUSE_HWHEEL_LEFT => "横滚←".into(),
        MOUSE_HWHEEL_RIGHT => "横滚→".into(),
        MOUSE_TRACKBALL_ROLL => "轨迹球".into(),
        MOUSE_FN1 => "功能键1".into(),
        MOUSE_FN2 => "功能键2".into(),
        0x08 => if is_mac { "⌫" } else { "Backspace" }.into(),
        0x09 => if is_mac { "⇥" } else { "Tab" }.into(),
        0x0D | 0x6C => if is_mac { "↩" } else { "Enter" }.into(),
        0x13 => "Pause".into(),
        0x14 => if is_mac { "⇪" } else { "Caps" }.into(),
        0x1B => "Esc".into(),
        0x20 => "Space".into(),
        0x21 => "PgUp".into(),
        0x22 => "PgDn".into(),
        0x23 => "End".into(),
        0x24 => "Home".into(),
        0x25 => "←".into(),
        0x26 => "↑".into(),
        0x27 => "→".into(),
        0x28 => "↓".into(),
        0x2C => "PrtSc".into(),
        0x2D => "Ins".into(),
        0x2E => if is_mac { "⌦" } else { "Del" }.into(),
        0x30..=0x39 => ((vk as u8) as char).to_string(),
        0x41..=0x5A => ((vk as u8) as char).to_string(),
        0x5B | 0x5C => if is_mac { "⌘" } else { "Win" }.into(),
        0x5D => "Menu".into(),
        0x60..=0x69 => format!("{}", vk - 0x60),
        0x6A => "*".into(),
        0x6B => "+".into(),
        0x6D => "-".into(),
        0x6E => ".".into(),
        0x6F => "/".into(),
        0x70..=0x7B => format!("F{}", vk - 0x6F),
        0x90 => "NumLock".into(),
        0x91 => "ScrLk".into(),
        0xA0 | 0xA1 | 0x10 => if is_mac { "⇧" } else { "Shift" }.into(),
        0xA2 | 0xA3 | 0x11 => if is_mac { "⌃" } else { "Ctrl" }.into(),
        0xA4 | 0xA5 | 0x12 => if is_mac { "⌥" } else { "Alt" }.into(),
        0xAD => "Mute".into(),
        0xAE => "Vol-".into(),
        0xAF => "Vol+".into(),
        0xB7 => "Calc".into(),
        0xBA => ";".into(),
        0xBB => "=".into(),
        0xBC => ",".into(),
        0xBD => "-".into(),
        0xBE => ".".into(),
        0xBF => "/".into(),
        0xC0 => "`".into(),
        0xDB => "[".into(),
        0xDC => "\\".into(),
        0xDD => "]".into(),
        0xDE => "'".into(),
        _ => format!("Key({vk})"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numpad_osd_labels_are_simplified() {
        assert_eq!(vk_to_osd_label(0x60, false), "0");
        assert_eq!(vk_to_osd_label(0x69, true), "9");
        assert_eq!(vk_to_osd_label(0x6A, false), "*");
        assert_eq!(vk_to_osd_label(0x6B, false), "+");
        assert_eq!(vk_to_osd_label(0x6D, false), "-");
        assert_eq!(vk_to_osd_label(0x6E, false), ".");
        assert_eq!(vk_to_osd_label(0x6F, false), "/");
    }

    #[test]
    fn modifier_tap_tracker_distinguishes_tap_and_combo() {
        let mut t = ModifierTapTracker::default();
        // Standalone tap: Ctrl down -> Ctrl up => emits LCtrl
        t.on_key_down(0xA2, true, 1);
        assert_eq!(t.on_key_up(0xA2), Some(0xA2));

        // Combo: Ctrl down -> C down -> C up -> Ctrl up => emits nothing
        t.on_key_down(0xA2, true, 1);
        t.on_key_down(0x43, false, 2);
        assert_eq!(t.on_key_up(0x43), None);
        assert_eq!(t.on_key_up(0xA2), None);

        // Mouse combo: Shift down -> Mouse click -> Shift up => emits nothing
        t.on_key_down(0xA0, true, 1);
        t.on_mouse_down();
        assert_eq!(t.on_key_up(0xA0), None);
    }

    #[test]
    fn shortcut_spec_parse_normalize_and_match() {
        assert_eq!(normalize_shortcut_str("ctrl + alt + o"), Some("Ctrl+Alt+O".into()));
        assert_eq!(normalize_shortcut_str("cmd+shift+k"), Some("Shift+Meta+K".into()));
        assert_eq!(normalize_shortcut_str("f9"), Some("F9".into()));
        // Plain letter or Shift+letter must be rejected to avoid breaking normal typing
        assert_eq!(normalize_shortcut_str("A"), None);
        assert_eq!(normalize_shortcut_str("Shift+A"), None);

        let spec = ShortcutSpec::parse("Ctrl+Alt+O").unwrap();
        let ev = KeyPressEvent {
            vk: b'O' as u16,
            label: "O".into(),
            is_modifier: false,
            is_mouse: false,
            tap_only: false,
            modifiers: Modifiers {
                ctrl: true,
                alt: true,
                shift: false,
                meta: false,
            },
            is_mac: false,
            device: None,
        };
        assert!(spec.matches(&ev));
        let mut wrong = ev.clone();
        wrong.modifiers.shift = true;
        assert!(!spec.matches(&wrong));
    }
}
