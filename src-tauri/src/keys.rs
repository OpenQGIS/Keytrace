use serde::{Deserialize, Serialize};

pub const MOUSE_LEFT: u16 = 1001;
pub const MOUSE_RIGHT: u16 = 1002;
pub const MOUSE_MIDDLE: u16 = 1003;
pub const MOUSE_X1: u16 = 1004;
pub const MOUSE_X2: u16 = 1005;
pub const MOUSE_WHEEL_UP: u16 = 1006;
pub const MOUSE_WHEEL_DOWN: u16 = 1007;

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

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyPressEvent {
    pub vk: u16,
    pub label: String,
    pub is_modifier: bool,
    pub is_mouse: bool,
    pub modifiers: Modifiers,
    pub is_mac: bool,
}

pub fn is_mouse_vk(vk: u16) -> bool {
    (MOUSE_LEFT..=MOUSE_WHEEL_DOWN).contains(&vk)
}

pub fn is_modifier_vk(vk: u16) -> bool {
    matches!(vk, 0xA0..=0xA5 | 0x5B | 0x5C | 0x10 | 0x11 | 0x12)
}

pub fn is_standalone_action_vk(vk: u16) -> bool {
    matches!(vk, 0x1B | 0x70..=0x7B) // Esc, F1-F12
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
        0x60..=0x69 => format!("Num{}", vk - 0x60),
        0x6A => "Num*".into(),
        0x6B => "Num+".into(),
        0x6D => "Num-".into(),
        0x6E => "Num.".into(),
        0x6F => "Num/".into(),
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
