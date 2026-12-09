use crate::keys::{
    is_modifier_vk, vk_to_osd_label, KeyPressEvent, ModifierTapTracker, Modifiers, MOUSE_LEFT,
    MOUSE_MIDDLE, MOUSE_RIGHT, MOUSE_WHEEL_DOWN, MOUSE_WHEEL_UP, MOUSE_X1, MOUSE_X2,
};
use crate::monitor::format_win_hw_id;
use std::cell::Cell;
use std::collections::HashSet;
use std::ffi::c_void;
use std::mem::{size_of, zeroed};
use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use windows_sys::core::GUID;
use windows_sys::Win32::Foundation::{BOOL, HWND, LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::Graphics::Gdi::{EnumDisplayDevicesW, DISPLAY_DEVICEW};
use windows_sys::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_INPROC_SERVER,
    COINIT_APARTMENTTHREADED,
};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::Accessibility::{SetWinEventHook, UnhookWinEvent, HWINEVENTHOOK};
use windows_sys::Win32::UI::Input::{
    GetRawInputData, RegisterRawInputDevices, HRAWINPUT, RAWINPUT, RAWINPUTDEVICE, RAWINPUTHEADER,
    RIDEV_INPUTSINK, RID_INPUT, RIM_TYPEKEYBOARD, RIM_TYPEMOUSE,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DispatchMessageW, GetMessageW, GetWindowLongW,
    RegisterClassW, SetWindowLongW, SetWindowPos, EDD_GET_DEVICE_INTERFACE_NAME,
    EVENT_OBJECT_FOCUS, EVENT_SYSTEM_FOREGROUND, GWL_EXSTYLE, GWL_STYLE, HWND_MESSAGE,
    HWND_TOPMOST, MSG, RI_KEY_BREAK, RI_KEY_E0, RI_KEY_E1, RI_MOUSE_BUTTON_4_DOWN,
    RI_MOUSE_BUTTON_5_DOWN, RI_MOUSE_LEFT_BUTTON_DOWN, RI_MOUSE_MIDDLE_BUTTON_DOWN,
    RI_MOUSE_RIGHT_BUTTON_DOWN, RI_MOUSE_WHEEL, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOOWNERZORDER,
    SWP_NOSIZE, WINEVENT_OUTOFCONTEXT, WINEVENT_SKIPOWNPROCESS, WM_INPUT, WNDCLASSW,
    WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_EX_TRANSPARENT,
};

type Callback = Box<dyn Fn(KeyPressEvent) + Send + Sync>;

static CALLBACK: OnceLock<Callback> = OnceLock::new();
static PRESSED: OnceLock<Mutex<HashSet<u16>>> = OnceLock::new();
static TAP_TRACKER: OnceLock<Mutex<ModifierTapTracker>> = OnceLock::new();

fn normalize(vk: u16, scan: u16, flags: u16) -> u16 {
    let e0 = (flags & RI_KEY_E0 as u16) != 0;
    if (flags & RI_KEY_E1 as u16) != 0 {
        return 0x13;
    }
    match vk {
        0x10 => if scan == 0x36 { 0xA1 } else { 0xA0 },
        0x11 => if e0 { 0xA3 } else { 0xA2 },
        0x12 => if e0 { 0xA5 } else { 0xA4 },
        0x0D if e0 => 0x6C,
        _ if !e0 => match vk {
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

fn emit_mouse(vk: u16) {
    if let Some(t) = TAP_TRACKER.get() {
        t.lock().unwrap().on_mouse_down();
    }
    let mods = PRESSED
        .get()
        .map(|p| current_modifiers(&p.lock().unwrap()))
        .unwrap_or_default();
    if let Some(cb) = CALLBACK.get() {
        cb(KeyPressEvent {
            vk,
            label: vk_to_osd_label(vk, false),
            is_modifier: false,
            is_mouse: true,
            tap_only: false,
            modifiers: mods,
            is_mac: false,
        });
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
        if res != u32::MAX && !raw.header.hDevice.is_null() {
            if raw.header.dwType == RIM_TYPEKEYBOARD {
                let kb = raw.data.keyboard;
                if kb.VKey != 0xFF {
                    let vk = normalize(kb.VKey, kb.MakeCode, kb.Flags);
                    let is_break = (kb.Flags & RI_KEY_BREAK as u16) != 0;
                    if let Some(pressed_lock) = PRESSED.get() {
                        let mut pressed = pressed_lock.lock().unwrap();
                        if is_break {
                            pressed.remove(&vk);
                            drop(pressed);
                            if let Some(tap_vk) =
                                TAP_TRACKER.get().and_then(|t| t.lock().unwrap().on_key_up(vk))
                            {
                                if let Some(cb) = CALLBACK.get() {
                                    cb(KeyPressEvent {
                                        vk: tap_vk,
                                        label: vk_to_osd_label(tap_vk, false),
                                        is_modifier: true,
                                        is_mouse: false,
                                        tap_only: true,
                                        modifiers: Modifiers::default(),
                                        is_mac: false,
                                    });
                                }
                            }
                        } else if pressed.insert(vk) {
                            let is_mod = is_modifier_vk(vk);
                            let count = pressed.len();
                            let mods = current_modifiers(&pressed);
                            drop(pressed);
                            if let Some(t) = TAP_TRACKER.get() {
                                t.lock().unwrap().on_key_down(vk, is_mod, count);
                            }
                            if let Some(cb) = CALLBACK.get() {
                                cb(KeyPressEvent {
                                    vk,
                                    label: vk_to_osd_label(vk, false),
                                    is_modifier: is_mod,
                                    is_mouse: false,
                                    tap_only: false,
                                    modifiers: mods,
                                    is_mac: false,
                                });
                            }
                        }
                    }
                }
            } else if raw.header.dwType == RIM_TYPEMOUSE {
                // Only process discrete button downs & scroll wheel; ignore all movement for 0% idle overhead
                let mouse = raw.data.mouse;
                let bf = mouse.Anonymous.Anonymous.usButtonFlags as u32;
                if bf != 0 {
                    if (bf & RI_MOUSE_LEFT_BUTTON_DOWN) != 0 {
                        emit_mouse(MOUSE_LEFT);
                    }
                    if (bf & RI_MOUSE_RIGHT_BUTTON_DOWN) != 0 {
                        emit_mouse(MOUSE_RIGHT);
                    }
                    if (bf & RI_MOUSE_MIDDLE_BUTTON_DOWN) != 0 {
                        emit_mouse(MOUSE_MIDDLE);
                    }
                    if (bf & RI_MOUSE_BUTTON_4_DOWN) != 0 {
                        emit_mouse(MOUSE_X1);
                    }
                    if (bf & RI_MOUSE_BUTTON_5_DOWN) != 0 {
                        emit_mouse(MOUSE_X2);
                    }
                    if (bf & RI_MOUSE_WHEEL) != 0 {
                        let delta = mouse.Anonymous.Anonymous.usButtonData as i16;
                        if delta > 0 {
                            emit_mouse(MOUSE_WHEEL_UP);
                        } else if delta < 0 {
                            emit_mouse(MOUSE_WHEEL_DOWN);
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
    let _ = TAP_TRACKER.set(Mutex::new(ModifierTapTracker::default()));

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

        let devices = [
            RAWINPUTDEVICE {
                usUsagePage: 0x01,
                usUsage: 0x06, // Keyboard
                dwFlags: RIDEV_INPUTSINK,
                hwndTarget: hwnd,
            },
            RAWINPUTDEVICE {
                usUsagePage: 0x01,
                usUsage: 0x02, // Mouse (button & wheel clicks)
                dwFlags: RIDEV_INPUTSINK,
                hwndTarget: hwnd,
            },
        ];
        if RegisterRawInputDevices(
            devices.as_ptr(),
            devices.len() as u32,
            size_of::<RAWINPUTDEVICE>() as u32,
        ) == 0
        {
            return;
        }

        let mut msg: MSG = zeroed();
        while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
            DispatchMessageW(&msg);
        }
    });
}

fn utf16_buf_to_string(buf: &[u16]) -> String {
    let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    String::from_utf16_lossy(&buf[..end]).trim().to_string()
}

/// Resolve a stable hardware ID and readable label for a Windows display adapter name (e.g. `\\.\DISPLAY1`).
pub fn hardware_display_id(raw_name: &str, idx: usize) -> (String, String) {
    let adapter_name = raw_name.trim();
    let fallback_label = {
        let c = adapter_name.trim_start_matches(r"\\.\");
        if c.is_empty() {
            format!("显示器 {}", idx + 1)
        } else {
            c.to_string()
        }
    };

    if adapter_name.is_empty() {
        return (format_win_hw_id("", &fallback_label), fallback_label);
    }

    let wide: Vec<u16> = adapter_name
        .encode_utf16()
        .chain(std::iter::once(0))
        .collect();
    unsafe {
        let mut dev: DISPLAY_DEVICEW = zeroed();
        dev.cb = size_of::<DISPLAY_DEVICEW>() as u32;
        if EnumDisplayDevicesW(wide.as_ptr(), 0, &mut dev, EDD_GET_DEVICE_INTERFACE_NAME) != 0 {
            let dev_id = utf16_buf_to_string(&dev.DeviceID);
            let dev_str = utf16_buf_to_string(&dev.DeviceString);
            let hw_id = format_win_hw_id(&dev_id, adapter_name);
            let is_generic = dev_str.is_empty()
                || dev_str.eq_ignore_ascii_case("Generic PnP Monitor")
                || dev_str.eq_ignore_ascii_case("通用即插即用监视器");
            let label = if is_generic {
                fallback_label
            } else {
                dev_str
            };
            return (hw_id, label);
        }
    }

    (format_win_hw_id("", adapter_name), fallback_label)
}

/// Ensure overlay window stays non-activating, click-through, hidden from Alt-Tab, and topmost.
pub fn configure_overlay_window(win: &tauri::WebviewWindow, always_on_fullscreen: bool) {
    if let Ok(hwnd) = win.hwnd() {
        let hwnd = hwnd.0 as HWND;
        unsafe {
            let ex = GetWindowLongW(hwnd, GWL_EXSTYLE) as u32;
            let mut next_ex = ex | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TRANSPARENT;
            if always_on_fullscreen {
                next_ex |= WS_EX_TOPMOST;
            }
            SetWindowLongW(hwnd, GWL_EXSTYLE, next_ex as i32);
            if always_on_fullscreen {
                SetWindowPos(
                    hwnd,
                    HWND_TOPMOST,
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER,
                );
            }
        }
    }
}

/// Lightweight z-order reinforcement for borderless fullscreen windows.
pub fn reinforce_overlay_topmost(win: &tauri::WebviewWindow) {
    if let Ok(hwnd) = win.hwnd() {
        let hwnd = hwnd.0 as HWND;
        unsafe {
            SetWindowPos(
                hwnd,
                HWND_TOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER,
            );
        }
    }
}

// ---------------------------------------------------------------------------
// Password input privacy guard (event-driven via SetWinEventHook + UIA)
// ---------------------------------------------------------------------------

const ES_PASSWORD: i32 = 0x0020;

const CLSID_CUI_AUTOMATION: GUID = GUID {
    data1: 0xff48dba4,
    data2: 0x60ef,
    data3: 0x4201,
    data4: [0xaa, 0x87, 0x54, 0x10, 0x3e, 0xef, 0x59, 0x4e],
};

const IID_IUI_AUTOMATION: GUID = GUID {
    data1: 0x30cbe57d,
    data2: 0xd9d0,
    data3: 0x452a,
    data4: [0xab, 0x13, 0x7a, 0xc5, 0xac, 0x48, 0x25, 0xee],
};

static PASSWORD_GUARD_STARTED: AtomicBool = AtomicBool::new(false);
static PASSWORD_GUARD_ENABLED: AtomicBool = AtomicBool::new(false);
static PASSWORD_ACTIVE: AtomicBool = AtomicBool::new(false);

thread_local! {
    static TLS_UIA: Cell<*mut c_void> = const { Cell::new(null_mut()) };
}

unsafe fn com_release(obj: *mut c_void) {
    if obj.is_null() {
        return;
    }
    let vtbl = *(obj as *const *const usize);
    let release: unsafe extern "system" fn(*mut c_void) -> u32 = std::mem::transmute(*vtbl.add(2));
    release(obj);
}

/// Query `IUIAutomation::GetFocusedElement` (vtable slot 8) and
/// `IUIAutomationElement::CurrentIsPassword` (vtable slot 35).
unsafe fn uia_focused_is_password(uia: *mut c_void) -> Option<bool> {
    if uia.is_null() {
        return None;
    }
    let uia_vtbl = *(uia as *const *const usize);
    let get_focused: unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> i32 =
        std::mem::transmute(*uia_vtbl.add(8));

    let mut elem: *mut c_void = null_mut();
    let hr = get_focused(uia, &mut elem);
    if hr < 0 || elem.is_null() {
        return None;
    }

    let elem_vtbl = *(elem as *const *const usize);
    let get_is_pwd: unsafe extern "system" fn(*mut c_void, *mut BOOL) -> i32 =
        std::mem::transmute(*elem_vtbl.add(35));

    let mut is_pwd: BOOL = 0;
    let hr2 = get_is_pwd(elem, &mut is_pwd);
    com_release(elem);
    if hr2 >= 0 {
        Some(is_pwd != 0)
    } else {
        None
    }
}

unsafe extern "system" fn focus_event_proc(
    _hook: HWINEVENTHOOK,
    _event: u32,
    hwnd: HWND,
    _id_object: i32,
    _id_child: i32,
    _event_thread: u32,
    _event_time: u32,
) {
    if !PASSWORD_GUARD_ENABLED.load(Ordering::Relaxed) {
        PASSWORD_ACTIVE.store(false, Ordering::Relaxed);
        return;
    }

    // Fast path: classic Win32 ES_PASSWORD style check (zero COM overhead)
    if !hwnd.is_null() {
        let style = GetWindowLongW(hwnd, GWL_STYLE);
        if (style & ES_PASSWORD) != 0 {
            PASSWORD_ACTIVE.store(true, Ordering::Relaxed);
            return;
        }
    }

    // Modern UI path (Chromium/Firefox/Edge, Electron, WPF, UWP, Windows Credential UI)
    let is_pwd = TLS_UIA
        .with(|cell| uia_focused_is_password(cell.get()))
        .unwrap_or(false);
    PASSWORD_ACTIVE.store(is_pwd, Ordering::Relaxed);
}

pub fn start_password_guard() {
    if PASSWORD_GUARD_STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    std::thread::spawn(|| unsafe {
        let co_hr = CoInitializeEx(null(), COINIT_APARTMENTTHREADED as u32);
        let mut uia: *mut c_void = null_mut();
        let _ = CoCreateInstance(
            &CLSID_CUI_AUTOMATION,
            null_mut(),
            CLSCTX_INPROC_SERVER,
            &IID_IUI_AUTOMATION,
            &mut uia,
        );
        TLS_UIA.with(|cell| cell.set(uia));

        let flags = WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS;
        let h_fg = SetWinEventHook(
            EVENT_SYSTEM_FOREGROUND,
            EVENT_SYSTEM_FOREGROUND,
            null_mut(),
            Some(focus_event_proc),
            0,
            0,
            flags,
        );
        let h_focus = SetWinEventHook(
            EVENT_OBJECT_FOCUS,
            EVENT_OBJECT_FOCUS,
            null_mut(),
            Some(focus_event_proc),
            0,
            0,
            flags,
        );

        let mut msg: MSG = zeroed();
        while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
            DispatchMessageW(&mut msg);
        }

        if !h_fg.is_null() {
            UnhookWinEvent(h_fg);
        }
        if !h_focus.is_null() {
            UnhookWinEvent(h_focus);
        }
        TLS_UIA.with(|cell| {
            com_release(cell.get());
            cell.set(null_mut());
        });
        if co_hr >= 0 {
            CoUninitialize();
        }
    });
}

pub fn set_password_guard_enabled(enabled: bool) {
    PASSWORD_GUARD_ENABLED.store(enabled, Ordering::Relaxed);
    if !enabled {
        PASSWORD_ACTIVE.store(false, Ordering::Relaxed);
    }
}

pub fn is_password_input_active() -> bool {
    PASSWORD_GUARD_ENABLED.load(Ordering::Relaxed) && PASSWORD_ACTIVE.load(Ordering::Relaxed)
}
