use crate::keys::{is_modifier_vk, vk_to_osd_label, KeyPressEvent, Modifiers};
use std::collections::HashSet;
use std::mem::{size_of, zeroed};
use std::ptr::{null, null_mut};
use std::sync::{Mutex, OnceLock};
use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::Input::{
    GetRawInputData, RegisterRawInputDevices, HRAWINPUT, RAWINPUT, RAWINPUTDEVICE, RAWINPUTHEADER,
    RIDEV_INPUTSINK, RID_INPUT, RIM_TYPEKEYBOARD,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DispatchMessageW, GetMessageW, RegisterClassW, HWND_MESSAGE,
    MSG, RI_KEY_BREAK, RI_KEY_E0, RI_KEY_E1, WM_INPUT, WNDCLASSW,
};

type Callback = Box<dyn Fn(KeyPressEvent) + Send + Sync>;

static CALLBACK: OnceLock<Callback> = OnceLock::new();
static PRESSED: OnceLock<Mutex<HashSet<u16>>> = OnceLock::new();

fn normalize(vk: u16, scan: u16, flags: u16) -> u16 {
    let e0 = (flags & RI_KEY_E0 as u16) != 0;
    if (flags & RI_KEY_E1 as u16) != 0 {
        return 0x13; // Pause
    }
    match vk {
        0x10 => {
            if scan == 0x36 {
                0xA1 // RShift
            } else {
                0xA0 // LShift
            }
        }
        0x11 => {
            if e0 {
                0xA3 // RCtrl
            } else {
                0xA2 // LCtrl
            }
        }
        0x12 => {
            if e0 {
                0xA5 // RAlt
            } else {
                0xA4 // LAlt
            }
        }
        0x0D if e0 => 0x6C, // Numpad Enter
        _ if !e0 => match vk {
            // Numpad keys with NumLock off arrive as navigation VKs without E0
            0x2D => 0x60,
            0x23 => 0x61,
            0x28 => 0x62,
            0x22 => 0x63,
            0x25 => 0x64,
            0x0C => 0x65,
            0x27 => 0x66,
            0x24 => 0x67,
            0x26 => 0x68,
            0x21 => 0x69,
            0x2E => 0x6E,
            _ => vk,
        },
        _ => vk,
    }
}

fn current_modifiers(pressed: &HashSet<u16>) -> Modifiers {
    Modifiers {
        ctrl: pressed.contains(&0xA2) || pressed.contains(&0xA3),
        alt: pressed.contains(&0xA4) || pressed.contains(&0xA5),
        shift: pressed.contains(&0xA0) || pressed.contains(&0xA1),
        meta: pressed.contains(&0x5B) || pressed.contains(&0x5C),
    }
}

unsafe extern "system" fn wndproc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if msg == WM_INPUT {
        let mut raw: RAWINPUT = zeroed();
        let mut size = size_of::<RAWINPUT>() as u32;
        let res = GetRawInputData(
            lparam as HRAWINPUT,
            RID_INPUT,
            &mut raw as *mut _ as *mut _,
            &mut size,
            size_of::<RAWINPUTHEADER>() as u32,
        );
        if res != u32::MAX
            && raw.header.dwType == RIM_TYPEKEYBOARD
            && !raw.header.hDevice.is_null()
        {
            let kb = raw.data.keyboard;
            if kb.VKey != 0xFF {
                let vk = normalize(kb.VKey, kb.MakeCode, kb.Flags);
                let is_break = (kb.Flags & RI_KEY_BREAK as u16) != 0;
                if let Some(pressed_lock) = PRESSED.get() {
                    let mut pressed = pressed_lock.lock().unwrap();
                    if is_break {
                        pressed.remove(&vk);
                    } else if pressed.insert(vk) {
                        let mods = current_modifiers(&pressed);
                        drop(pressed);
                        if let Some(cb) = CALLBACK.get() {
                            cb(KeyPressEvent {
                                vk,
                                label: vk_to_osd_label(vk, false),
                                is_modifier: is_modifier_vk(vk),
                                modifiers: mods,
                                is_mac: false,
                            });
                        }
                    }
                }
            }
        }
    }
    DefWindowProcW(hwnd, msg, wparam, lparam)
}

pub fn start_listener<F>(on_key: F)
where
    F: Fn(KeyPressEvent) + Send + Sync + 'static,
{
    let _ = CALLBACK.set(Box::new(on_key));
    let _ = PRESSED.set(Mutex::new(HashSet::new()));

    std::thread::spawn(|| unsafe {
        let class_name: Vec<u16> = "KeytraceRawInput\0".encode_utf16().collect();
        let hinst = GetModuleHandleW(null());
        let wc = WNDCLASSW {
            lpfnWndProc: Some(wndproc),
            hInstance: hinst,
            lpszClassName: class_name.as_ptr(),
            ..zeroed()
        };
        RegisterClassW(&wc);

        let hwnd = CreateWindowExW(
            0,
            class_name.as_ptr(),
            null(),
            0,
            0,
            0,
            0,
            0,
            HWND_MESSAGE,
            null_mut(),
            hinst,
            null(),
        );
        if hwnd.is_null() {
            return;
        }

        let rid = RAWINPUTDEVICE {
            usUsagePage: 0x01, // Generic Desktop
            usUsage: 0x06,     // Keyboard
            dwFlags: RIDEV_INPUTSINK,
            hwndTarget: hwnd,
        };
        if RegisterRawInputDevices(&rid, 1, size_of::<RAWINPUTDEVICE>() as u32) == 0 {
            return;
        }

        let mut msg: MSG = zeroed();
        while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
            DispatchMessageW(&msg);
        }
    });
}
