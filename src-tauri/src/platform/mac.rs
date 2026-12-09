use crate::keys::{
    is_modifier_vk, vk_to_osd_label, KeyPressEvent, ModifierTapTracker, Modifiers, MOUSE_LEFT,
    MOUSE_MIDDLE, MOUSE_RIGHT, MOUSE_WHEEL_DOWN, MOUSE_WHEEL_UP, MOUSE_X1, MOUSE_X2,
};
use crate::monitor::format_mac_hw_id;
use core_foundation::runloop::{kCFRunLoopCommonModes, CFRunLoop};
use core_graphics::display::{CGDirectDisplayID, CGDisplayBounds, CGGetActiveDisplayList};
use core_graphics::event::{
    CGEventFlags, CGEventTap, CGEventTapLocation, CGEventTapOptions, CGEventTapPlacement,
    CGEventType, EventField,
};
use std::collections::HashSet;
use std::ffi::{c_char, c_void};
use std::process::Command;
use std::sync::{Arc, Mutex};

#[link(name = "Carbon", kind = "framework")]
extern "C" {
    fn IsSecureEventInputEnabled() -> u8;
}

extern "C" {
    fn CGPreflightListenEventAccess() -> bool;
    fn CGRequestListenEventAccess() -> bool;
    fn CGDisplayVendorNumber(display: CGDirectDisplayID) -> u32;
    fn CGDisplayModelNumber(display: CGDirectDisplayID) -> u32;
    fn CGDisplaySerialNumber(display: CGDirectDisplayID) -> u32;
    fn CGDisplayUnitNumber(display: CGDirectDisplayID) -> u32;
    fn sel_registerName(name: *const c_char) -> *mut c_void;
    fn objc_msgSend();
}

pub fn has_input_permission() -> bool {
    unsafe { CGPreflightListenEventAccess() }
}

pub fn open_permission_settings() {
    unsafe {
        let _ = CGRequestListenEventAccess();
    }
    let _ = Command::new("open")
        .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent")
        .spawn();
}

fn mac_keycode_to_vk(code: u16) -> Option<u16> {
    let vk = match code {
        0x00 => b'A' as u16,
        0x01 => b'S' as u16,
        0x02 => b'D' as u16,
        0x03 => b'F' as u16,
        0x04 => b'H' as u16,
        0x05 => b'G' as u16,
        0x06 => b'Z' as u16,
        0x07 => b'X' as u16,
        0x08 => b'C' as u16,
        0x09 => b'V' as u16,
        0x0B => b'B' as u16,
        0x0C => b'Q' as u16,
        0x0D => b'W' as u16,
        0x0E => b'E' as u16,
        0x0F => b'R' as u16,
        0x10 => b'Y' as u16,
        0x11 => b'T' as u16,
        0x12 => b'1' as u16,
        0x13 => b'2' as u16,
        0x14 => b'3' as u16,
        0x15 => b'4' as u16,
        0x16 => b'6' as u16,
        0x17 => b'5' as u16,
        0x18 => 0xBB,
        0x19 => b'9' as u16,
        0x1A => b'7' as u16,
        0x1B => 0xBD,
        0x1C => b'8' as u16,
        0x1D => b'0' as u16,
        0x1E => 0xDD,
        0x1F => b'O' as u16,
        0x20 => b'U' as u16,
        0x21 => 0xDB,
        0x22 => b'I' as u16,
        0x23 => b'P' as u16,
        0x24 => 0x0D,
        0x25 => b'L' as u16,
        0x26 => b'J' as u16,
        0x27 => 0xDE,
        0x28 => b'K' as u16,
        0x29 => 0xBA,
        0x2A => 0xDC,
        0x2B => 0xBC,
        0x2C => 0xBF,
        0x2D => b'N' as u16,
        0x2E => b'M' as u16,
        0x2F => 0xBE,
        0x30 => 0x09,
        0x31 => 0x20,
        0x32 => 0xC0,
        0x33 => 0x08,
        0x35 => 0x1B,
        0x36 => 0x5C,
        0x37 => 0x5B,
        0x38 => 0xA0,
        0x39 => 0x14,
        0x3A => 0xA4,
        0x3B => 0xA2,
        0x3C => 0xA1,
        0x3D => 0xA5,
        0x3E => 0xA3,
        0x41 => 0x6E,
        0x43 => 0x6A,
        0x45 => 0x6B,
        0x47 => 0x90,
        0x4B => 0x6F,
        0x4C => 0x6C,
        0x4E => 0x6D,
        0x52 => 0x60,
        0x53 => 0x61,
        0x54 => 0x62,
        0x55 => 0x63,
        0x56 => 0x64,
        0x57 => 0x65,
        0x58 => 0x66,
        0x59 => 0x67,
        0x5B => 0x68,
        0x5C => 0x69,
        0x60 => 0x74,
        0x61 => 0x75,
        0x62 => 0x76,
        0x63 => 0x72,
        0x64 => 0x77,
        0x65 => 0x78,
        0x67 => 0x7A,
        0x6D => 0x79,
        0x6F => 0x7B,
        0x72 => 0x2D,
        0x73 => 0x24,
        0x74 => 0x21,
        0x75 => 0x2E,
        0x76 => 0x73,
        0x77 => 0x23,
        0x78 => 0x71,
        0x79 => 0x22,
        0x7A => 0x70,
        0x7B => 0x25,
        0x7C => 0x27,
        0x7D => 0x28,
        0x7E => 0x26,
        _ => return None,
    };
    Some(vk)
}

fn flags_to_modifiers(flags: CGEventFlags) -> Modifiers {
    Modifiers {
        ctrl: flags.contains(CGEventFlags::CGEventFlagControl),
        alt: flags.contains(CGEventFlags::CGEventFlagAlternate),
        shift: flags.contains(CGEventFlags::CGEventFlagShift),
        meta: flags.contains(CGEventFlags::CGEventFlagCommand),
    }
}

fn modifier_flag_for_mac_code(code: u16) -> Option<CGEventFlags> {
    match code {
        0x36 | 0x37 => Some(CGEventFlags::CGEventFlagCommand),
        0x38 | 0x3C => Some(CGEventFlags::CGEventFlagShift),
        0x3A | 0x3D => Some(CGEventFlags::CGEventFlagAlternate),
        0x3B | 0x3E => Some(CGEventFlags::CGEventFlagControl),
        0x39 => Some(CGEventFlags::CGEventFlagAlphaShift),
        _ => None,
    }
}

pub fn start_listener<F>(on_key: F)
where
    F: Fn(KeyPressEvent) + Send + Sync + 'static,
{
    let cb = Arc::new(on_key);
    let pressed = Arc::new(Mutex::new(HashSet::<u16>::new()));
    let tap_tracker = Arc::new(Mutex::new(ModifierTapTracker::default()));

    std::thread::spawn(move || {
        let cb_clone = Arc::clone(&cb);
        let pressed_clone = Arc::clone(&pressed);
        let tap_clone = Arc::clone(&tap_tracker);

        let tap = CGEventTap::new(
            CGEventTapLocation::HID,
            CGEventTapPlacement::HeadInsertEventTap,
            CGEventTapOptions::ListenOnly,
            vec![
                CGEventType::KeyDown,
                CGEventType::KeyUp,
                CGEventType::FlagsChanged,
                CGEventType::LeftMouseDown,
                CGEventType::RightMouseDown,
                CGEventType::OtherMouseDown,
                CGEventType::ScrollWheel,
            ],
            move |_proxy, etype, event| {
                let flags = event.get_flags();
                let mods = flags_to_modifiers(flags);

                match etype {
                    CGEventType::LeftMouseDown => {
                        tap_clone.lock().unwrap().on_mouse_down();
                        cb_clone(KeyPressEvent {
                            vk: MOUSE_LEFT,
                            label: vk_to_osd_label(MOUSE_LEFT, true),
                            is_modifier: false,
                            is_mouse: true,
                            tap_only: false,
                            modifiers: mods,
                            is_mac: true,
                            device: None,
                        });
                    }
                    CGEventType::RightMouseDown => {
                        tap_clone.lock().unwrap().on_mouse_down();
                        cb_clone(KeyPressEvent {
                            vk: MOUSE_RIGHT,
                            label: vk_to_osd_label(MOUSE_RIGHT, true),
                            is_modifier: false,
                            is_mouse: true,
                            tap_only: false,
                            modifiers: mods,
                            is_mac: true,
                            device: None,
                        });
                    }
                    CGEventType::OtherMouseDown => {
                        let btn = event.get_integer_value_field(EventField::MOUSE_EVENT_BUTTON_NUMBER);
                        let vk = match btn {
                            2 => MOUSE_MIDDLE,
                            3 => MOUSE_X1,
                            4 => MOUSE_X2,
                            _ => return None,
                        };
                        tap_clone.lock().unwrap().on_mouse_down();
                        cb_clone(KeyPressEvent {
                            vk,
                            label: vk_to_osd_label(vk, true),
                            is_modifier: false,
                            is_mouse: true,
                            tap_only: false,
                            modifiers: mods,
                            is_mac: true,
                            device: None,
                        });
                    }
                    CGEventType::ScrollWheel => {
                        let delta = event.get_integer_value_field(EventField::SCROLL_WHEEL_EVENT_DELTA_AXIS_1);
                        let vk = if delta > 0 {
                            MOUSE_WHEEL_UP
                        } else if delta < 0 {
                            MOUSE_WHEEL_DOWN
                        } else {
                            return None;
                        };
                        tap_clone.lock().unwrap().on_mouse_down();
                        cb_clone(KeyPressEvent {
                            vk,
                            label: vk_to_osd_label(vk, true),
                            is_modifier: false,
                            is_mouse: true,
                            tap_only: false,
                            modifiers: mods,
                            is_mac: true,
                            device: None,
                        });
                    }
                    CGEventType::KeyDown => {
                        let code = event.get_integer_value_field(EventField::KEYBOARD_EVENT_KEYCODE) as u16;
                        if let Some(vk) = mac_keycode_to_vk(code) {
                            let is_repeat =
                                event.get_integer_value_field(EventField::KEYBOARD_EVENT_AUTOREPEAT) != 0;
                            if !is_repeat {
                                let is_mod = is_modifier_vk(vk);
                                let count = pressed_clone.lock().unwrap().len();
                                tap_clone.lock().unwrap().on_key_down(vk, is_mod, count + 1);
                                cb_clone(KeyPressEvent {
                                    vk,
                                    label: vk_to_osd_label(vk, true),
                                    is_modifier: is_mod,
                                    is_mouse: false,
                                    tap_only: false,
                                    modifiers: mods,
                                    is_mac: true,
                                    device: None,
                                });
                            }
                        }
                    }
                    CGEventType::FlagsChanged => {
                        let code = event.get_integer_value_field(EventField::KEYBOARD_EVENT_KEYCODE) as u16;
                        if let (Some(vk), Some(flag)) =
                            (mac_keycode_to_vk(code), modifier_flag_for_mac_code(code))
                        {
                            let is_down = flags.contains(flag);
                            let mut set = pressed_clone.lock().unwrap();
                            if is_down {
                                if set.insert(vk) {
                                    let count = set.len();
                                    drop(set);
                                    tap_clone.lock().unwrap().on_key_down(vk, true, count);
                                    cb_clone(KeyPressEvent {
                                        vk,
                                        label: vk_to_osd_label(vk, true),
                                        is_modifier: true,
                                        is_mouse: false,
                                        tap_only: false,
                                        modifiers: mods,
                                        is_mac: true,
                                        device: None,
                                    });
                                }
                            } else {
                                set.remove(&vk);
                                drop(set);
                                if let Some(tap_vk) = tap_clone.lock().unwrap().on_key_up(vk) {
                                    cb_clone(KeyPressEvent {
                                        vk: tap_vk,
                                        label: vk_to_osd_label(tap_vk, true),
                                        is_modifier: true,
                                        is_mouse: false,
                                        tap_only: true,
                                        modifiers: Modifiers::default(),
                                        is_mac: true,
                                        device: None,
                                    });
                                }
                            }
                        }
                    }
                    _ => {}
                }
                None
            },
        );

        if let Ok(tap) = tap {
            unsafe {
                let loop_source = tap
                    .mach_port
                    .create_runloop_source(0)
                    .expect("runloop source");
                let current_loop = CFRunLoop::get_current();
                current_loop.add_source(&loop_source, kCFRunLoopCommonModes);
                tap.enable();
                CFRunLoop::run_current();
            }
        }
    });
}

/// Match a Tauri monitor's origin against CoreGraphics active displays to derive a hardware-stable ID.
pub fn hardware_display_id(
    raw_name: &str,
    pos_x: i32,
    pos_y: i32,
    scale_factor: f64,
    idx: usize,
) -> (String, String) {
    let clean = raw_name.trim();
    let label = if clean.is_empty() {
        format!("显示器 {}", idx + 1)
    } else {
        clean.to_string()
    };

    let scale = if scale_factor > 0.0 { scale_factor } else { 1.0 };
    let target_lx = pos_x as f64 / scale;
    let target_ly = pos_y as f64 / scale;

    let mut ids = [0u32; 16];
    let mut count: u32 = 0;
    let ok = unsafe { CGGetActiveDisplayList(ids.len() as u32, ids.as_mut_ptr(), &mut count) == 0 };
    if ok && count > 0 {
        let slice = &ids[..(count as usize).min(ids.len())];
        let matched = slice
            .iter()
            .copied()
            .find(|&did| {
                let b = unsafe { CGDisplayBounds(did) };
                (b.origin.x - target_lx).abs() < 4.0 && (b.origin.y - target_ly).abs() < 4.0
            })
            .or_else(|| slice.get(idx).copied());

        if let Some(did) = matched {
            let (vendor, model, serial, unit) = unsafe {
                (
                    CGDisplayVendorNumber(did),
                    CGDisplayModelNumber(did),
                    CGDisplaySerialNumber(did),
                    CGDisplayUnitNumber(did),
                )
            };
            return (format_mac_hw_id(vendor, model, serial, unit), label);
        }
    }

    (format!("hw:mac:name:{label}"), label)
}

/// Configure NSWindow collectionBehavior and window level so the overlay persists across
/// macOS Spaces and native Fullscreen apps without stealing focus.
pub fn configure_overlay_window(win: &tauri::WebviewWindow, always_on_fullscreen: bool) {
    if let Ok(ns_win) = win.ns_window() {
        if ns_win.is_null() {
            return;
        }
        unsafe {
            let msg_send_usize: unsafe extern "C" fn(*mut c_void, *mut c_void, usize) =
                std::mem::transmute(objc_msgSend as *const ());
            let msg_send_isize: unsafe extern "C" fn(*mut c_void, *mut c_void, isize) =
                std::mem::transmute(objc_msgSend as *const ());
            let msg_send_bool: unsafe extern "C" fn(*mut c_void, *mut c_void, i8) =
                std::mem::transmute(objc_msgSend as *const ());

            // CanJoinAllSpaces (1<<0) | Stationary (1<<4) | IgnoresCycle (1<<6) | FullScreenAuxiliary (1<<8)
            let behavior: usize = if always_on_fullscreen {
                (1 << 0) | (1 << 4) | (1 << 6) | (1 << 8)
            } else {
                (1 << 4) | (1 << 6)
            };
            let level: isize = if always_on_fullscreen { 1000 } else { 3 };

            let sel_behavior = sel_registerName(b"setCollectionBehavior:\0".as_ptr() as *const c_char);
            let sel_level = sel_registerName(b"setLevel:\0".as_ptr() as *const c_char);
            let sel_hides = sel_registerName(b"setHidesOnDeactivate:\0".as_ptr() as *const c_char);

            msg_send_usize(ns_win, sel_behavior, behavior);
            msg_send_isize(ns_win, sel_level, level);
            msg_send_bool(ns_win, sel_hides, 0);
        }
    }
}

/// Native macOS secure event input detection (password fields, sudo, 1Password, etc.).
pub fn is_password_input_active() -> bool {
    unsafe { IsSecureEventInputEnabled() != 0 }
}
