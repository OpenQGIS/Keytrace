use crate::keys::{
    is_modifier_vk, vk_to_osd_label, InputDeviceMeta, KeyPressEvent, ModifierTapTracker, Modifiers,
    MouseMoveBatch, TrackSample, MOUSE_HWHEEL_LEFT, MOUSE_HWHEEL_RIGHT, MOUSE_LEFT, MOUSE_MIDDLE,
    MOUSE_RIGHT, MOUSE_WHEEL_DOWN, MOUSE_WHEEL_UP, MOUSE_X1, MOUSE_X2,
};
use crate::monitor::format_win_hw_id;
use std::cell::{Cell, RefCell};
use std::collections::{HashMap, HashSet};
use std::ffi::c_void;
use std::mem::{size_of, zeroed};
use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::Instant;
use windows_sys::core::GUID;
use windows_sys::Win32::Foundation::{BOOL, HANDLE, HWND, LPARAM, LRESULT, POINT, WPARAM};
use windows_sys::Win32::Graphics::Gdi::{
    EnumDisplayDevicesW, GetMonitorInfoW, MonitorFromPoint, DISPLAY_DEVICEW, MONITORINFOEXW,
    MONITOR_DEFAULTTONEAREST,
};
use windows_sys::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_INPROC_SERVER,
    COINIT_APARTMENTTHREADED,
};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::Accessibility::{SetWinEventHook, UnhookWinEvent, HWINEVENTHOOK};
use windows_sys::Win32::UI::HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI};
use windows_sys::Win32::UI::Input::{
    GetRawInputData, GetRawInputDeviceInfoW, RegisterRawInputDevices, HRAWINPUT, RAWINPUT,
    RAWINPUTDEVICE, RAWINPUTHEADER, RIDEV_INPUTSINK, RIDI_DEVICENAME, RID_INPUT,
    RIM_TYPEKEYBOARD, RIM_TYPEMOUSE,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DispatchMessageW, GetCursorPos, GetMessageW, GetWindowLongW,
    RegisterClassW, SetWindowLongW, SetWindowPos, EDD_GET_DEVICE_INTERFACE_NAME,
    EVENT_OBJECT_FOCUS, EVENT_SYSTEM_FOREGROUND, GWL_EXSTYLE, GWL_STYLE, HWND_MESSAGE,
    HWND_TOPMOST, MSG, RI_KEY_BREAK, RI_KEY_E0, RI_KEY_E1,
    RI_MOUSE_BUTTON_4_DOWN, RI_MOUSE_BUTTON_5_DOWN, RI_MOUSE_HWHEEL, RI_MOUSE_LEFT_BUTTON_DOWN,
    RI_MOUSE_MIDDLE_BUTTON_DOWN, RI_MOUSE_RIGHT_BUTTON_DOWN, RI_MOUSE_WHEEL, SWP_NOACTIVATE,
    SWP_NOMOVE, SWP_NOOWNERZORDER, SWP_NOSIZE, WINEVENT_OUTOFCONTEXT, WINEVENT_SKIPOWNPROCESS,
    WM_INPUT, WNDCLASSW, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_EX_TRANSPARENT,
};

const MOUSE_MOVE_ABSOLUTE: u32 = 0x01;

type Callback = Box<dyn Fn(KeyPressEvent) + Send + Sync>;
type MouseMoveCallback = Box<dyn Fn(MouseMoveBatch) + Send + Sync>;

static CALLBACK: OnceLock<Callback> = OnceLock::new();
static MOUSE_MOVE_CB: OnceLock<MouseMoveCallback> = OnceLock::new();
static TRACK_PATH_ENABLED: AtomicBool = AtomicBool::new(false);
static PRESSED: OnceLock<Mutex<HashSet<u16>>> = OnceLock::new();
static TAP_TRACKER: OnceLock<Mutex<ModifierTapTracker>> = OnceLock::new();

pub fn set_track_path_enabled(enabled: bool) {
    TRACK_PATH_ENABLED.store(enabled, Ordering::Relaxed);
}

fn fnv1a_64(bytes: &[u8]) -> u64 {
    let mut h: u64 = 0xcbf29ce484222325;
    for &b in bytes {
        h ^= b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    h
}

fn vendor_name(vid: &str) -> Option<&'static str> {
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

fn extract_hex_tag(upper: &str, tag: &str) -> Option<String> {
    let idx = upper.find(tag)?;
    let rest = &upper[idx + tag.len()..];
    let code: String = rest.chars().take(4).collect();
    if code.len() == 4 && code.chars().all(|c| c.is_ascii_hexdigit()) {
        Some(code)
    } else {
        None
    }
}

/// Parse a Windows Raw Input HID device interface path into an anonymous stable ID + friendly label.
pub(crate) fn parse_win_raw_device_id(raw_path: &str, is_mouse: bool) -> InputDeviceMeta {
    let kind = if is_mouse { "mouse" } else { "keyboard" }.to_string();
    let prefix = if is_mouse { "ms" } else { "kb" };
    let trimmed = raw_path.trim().trim_end_matches('\0');
    // Strip trailing volatile interface GUID `#{...}`
    let stable = match trimmed.rfind("#{") {
        Some(pos) => &trimmed[..pos],
        None => trimmed,
    };
    let upper = stable.to_ascii_uppercase();
    let hash = fnv1a_64(upper.as_bytes());
    let id = format!("{prefix}_{:08x}", (hash & 0xffff_ffff) as u32);

    let vid = extract_hex_tag(&upper, "VID_").or_else(|| extract_hex_tag(&upper, "VID&0002"));
    let pid = extract_hex_tag(&upper, "PID_").or_else(|| extract_hex_tag(&upper, "PID&"));
    let (vid_pid, name) = match (vid, pid) {
        (Some(v), Some(p)) => {
            let vp = format!("{v}:{p}");
            let label = match vendor_name(&v) {
                Some(brand) => format!("{brand} ({vp})"),
                None => format!("{} ({vp})", if is_mouse { "Mouse" } else { "Keyboard" }),
            };
            (vp, label)
        }
        _ => (
            String::new(),
            if is_mouse {
                format!("Mouse ({})", &id[3..7])
            } else {
                format!("Keyboard ({})", &id[3..7])
            },
        ),
    };

    InputDeviceMeta {
        id,
        kind,
        name,
        vid_pid,
    }
}

unsafe fn query_raw_device_meta(hdevice: HANDLE, is_mouse: bool) -> Option<InputDeviceMeta> {
    if hdevice.is_null() {
        return None;
    }
    let key = ((hdevice as usize) << 1) | (is_mouse as usize);
    thread_local! {
        static CACHE: RefCell<HashMap<usize, InputDeviceMeta>> = RefCell::new(HashMap::new());
    }
    let cached = CACHE.with(|c| c.borrow().get(&key).cloned());
    if cached.is_some() {
        return cached;
    }
    let mut len: u32 = 0;
    let r1 = GetRawInputDeviceInfoW(hdevice, RIDI_DEVICENAME, null_mut(), &mut len);
    if r1 == u32::MAX || len == 0 || len > 1024 {
        return None;
    }
    let mut buf = vec![0u16; len as usize];
    let r2 = GetRawInputDeviceInfoW(hdevice, RIDI_DEVICENAME, buf.as_mut_ptr() as *mut c_void, &mut len);
    if r2 == u32::MAX {
        return None;
    }
    let path = String::from_utf16_lossy(&buf);
    let meta = parse_win_raw_device_id(&path, is_mouse);
    CACHE.with(|c| {
        let mut m = c.borrow_mut();
        if m.len() > 64 {
            m.clear();
        }
        m.insert(key, meta.clone());
    });
    Some(meta)
}

struct MoveAccumulator {
    device: Option<InputDeviceMeta>,
    raw_dist: f64,
    dist_dp: f64,
    last_cursor: Option<(i32, i32)>,
    last_track_pt: Option<(i32, i32)>,
    last_track_time: Instant,
    samples: Vec<TrackSample>,
    last_sample: Instant,
    last_flush: Instant,
}

impl MoveAccumulator {
    fn new() -> Self {
        let now = Instant::now();
        Self {
            device: None,
            raw_dist: 0.0,
            dist_dp: 0.0,
            last_cursor: None,
            last_track_pt: None,
            last_track_time: now,
            samples: Vec::new(),
            last_sample: now,
            last_flush: now,
        }
    }

    fn flush(&mut self) {
        let dp = self.dist_dp.round() as u64;
        let raw = self.raw_dist.round() as u64;
        let samples = std::mem::take(&mut self.samples);
        self.dist_dp = 0.0;
        self.raw_dist = 0.0;
        self.last_flush = Instant::now();
        if dp > 0 || raw > 0 || !samples.is_empty() {
            if let Some(cb) = MOUSE_MOVE_CB.get() {
                cb(MouseMoveBatch {
                    device: self.device.clone(),
                    dist_dp: dp,
                    raw_dist: raw,
                    samples,
                });
            }
        }
    }

    unsafe fn record(&mut self, dev: Option<InputDeviceMeta>, dx: i32, dy: i32) {
        let dev_changed = match (&self.device, &dev) {
            (Some(a), Some(b)) => a.id != b.id,
            (None, Some(_)) => true,
            _ => false,
        };
        if dev_changed {
            self.flush();
            self.device = dev;
        } else if self.device.is_none() && dev.is_some() {
            self.device = dev;
        }

        if dx != 0 || dy != 0 {
            self.raw_dist += ((dx as f64).hypot(dy as f64)).min(4000.0);
        }

        let now = Instant::now();
        if now.duration_since(self.last_sample).as_millis() >= 25 {
            self.last_sample = now;
            let mut pt: POINT = zeroed();
            if GetCursorPos(&mut pt) != 0 {
                let hmon = MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST);
                let mut dpi_x: u32 = 96;
                let mut dpi_y: u32 = 96;
                if !hmon.is_null() {
                    let _ = GetDpiForMonitor(hmon, MDT_EFFECTIVE_DPI, &mut dpi_x, &mut dpi_y);
                }
                let scale = (dpi_x.max(48) as f64) / 96.0;
                if let Some((lx, ly)) = self.last_cursor {
                    let sdx = (pt.x - lx) as f64;
                    let sdy = (pt.y - ly) as f64;
                    if sdx != 0.0 || sdy != 0.0 {
                        let dp = sdx.hypot(sdy) / scale;
                        // Ignore single-step teleports (RDP / game cursor recenter)
                        if dp < 1200.0 {
                            self.dist_dp += dp;
                        }
                    }
                }
                self.last_cursor = Some((pt.x, pt.y));

                // Optional normalized cursor path sampling (0 overhead when disabled; auto-paused in password fields)
                if TRACK_PATH_ENABLED.load(Ordering::Relaxed)
                    && !is_password_input_active()
                    && !hmon.is_null()
                {
                    let moved_enough = match self.last_track_pt {
                        None => true,
                        Some((tx, ty)) => (((pt.x - tx) as f64).hypot((pt.y - ty) as f64) / scale) >= 8.0,
                    };
                    if moved_enough {
                        let mut mi: MONITORINFOEXW = zeroed();
                        mi.monitorInfo.cbSize = size_of::<MONITORINFOEXW>() as u32;
                        if GetMonitorInfoW(hmon, &mut mi.monitorInfo as *mut _) != 0 {
                            let rc = mi.monitorInfo.rcMonitor;
                            let w = (rc.right - rc.left).max(1);
                            let h = (rc.bottom - rc.top).max(1);
                            let u = (((pt.x - rc.left) as f64 / w as f64).clamp(0.0, 1.0) * 1000.0).round() as u16;
                            let v = (((pt.y - rc.top) as f64 / h as f64).clamp(0.0, 1.0) * 1000.0).round() as u16;
                            let nul = mi.szDevice.iter().position(|&c| c == 0).unwrap_or(mi.szDevice.len());
                            let raw_dev = String::from_utf16_lossy(&mi.szDevice[..nul]);
                            let mon_name = raw_dev.trim_start_matches(r"\\.\").to_string();
                            let dt_ms = now.duration_since(self.last_track_time).as_millis().min(60_000) as u16;
                            self.last_track_pt = Some((pt.x, pt.y));
                            self.last_track_time = now;
                            if self.samples.len() < 2000 {
                                self.samples.push(TrackSample {
                                    monitor_id: raw_dev,
                                    monitor_name: if mon_name.is_empty() { "DISPLAY".into() } else { mon_name },
                                    width: w as u32,
                                    height: h as u32,
                                    u,
                                    v,
                                    dt_ms,
                                });
                            }
                        }
                    }
                }
            }
        }

        if now.duration_since(self.last_flush).as_millis() >= 2000 {
            self.flush();
        }
    }
}

thread_local! {
    static MOVE_ACC: RefCell<MoveAccumulator> = RefCell::new(MoveAccumulator::new());
}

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

fn emit_mouse(vk: u16, device: Option<InputDeviceMeta>) {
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
            device,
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
                    let dev = query_raw_device_meta(raw.header.hDevice, false);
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
                                        device: dev,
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
                                    device: dev,
                                });
                            }
                        }
                    }
                }
            } else if raw.header.dwType == RIM_TYPEMOUSE {
                let dev = query_raw_device_meta(raw.header.hDevice, true);
                let mouse = raw.data.mouse;
                if (mouse.usFlags as u32 & MOUSE_MOVE_ABSOLUTE) == 0
                    && (mouse.lLastX != 0 || mouse.lLastY != 0)
                {
                    MOVE_ACC.with(|acc| acc.borrow_mut().record(dev.clone(), mouse.lLastX, mouse.lLastY));
                }
                let bf = mouse.Anonymous.Anonymous.usButtonFlags as u32;
                if bf != 0 {
                    MOVE_ACC.with(|acc| acc.borrow_mut().flush());
                    if (bf & RI_MOUSE_LEFT_BUTTON_DOWN) != 0 {
                        emit_mouse(MOUSE_LEFT, dev.clone());
                    }
                    if (bf & RI_MOUSE_RIGHT_BUTTON_DOWN) != 0 {
                        emit_mouse(MOUSE_RIGHT, dev.clone());
                    }
                    if (bf & RI_MOUSE_MIDDLE_BUTTON_DOWN) != 0 {
                        emit_mouse(MOUSE_MIDDLE, dev.clone());
                    }
                    if (bf & RI_MOUSE_BUTTON_4_DOWN) != 0 {
                        emit_mouse(MOUSE_X1, dev.clone());
                    }
                    if (bf & RI_MOUSE_BUTTON_5_DOWN) != 0 {
                        emit_mouse(MOUSE_X2, dev.clone());
                    }
                    if (bf & RI_MOUSE_WHEEL) != 0 {
                        let delta = mouse.Anonymous.Anonymous.usButtonData as i16;
                        if delta > 0 {
                            emit_mouse(MOUSE_WHEEL_UP, dev.clone());
                        } else if delta < 0 {
                            emit_mouse(MOUSE_WHEEL_DOWN, dev.clone());
                        }
                    }
                    if (bf & RI_MOUSE_HWHEEL) != 0 {
                        let delta = mouse.Anonymous.Anonymous.usButtonData as i16;
                        if delta > 0 {
                            emit_mouse(MOUSE_HWHEEL_RIGHT, dev.clone());
                        } else if delta < 0 {
                            emit_mouse(MOUSE_HWHEEL_LEFT, dev.clone());
                        }
                    }
                }
            }
        }
    }
    DefWindowProcW(hwnd, msg, wparam, lparam)
}

pub fn start_listener<F, M>(on_key: F, on_mouse_move: M)
where
    F: Fn(KeyPressEvent) + Send + Sync + 'static,
    M: Fn(MouseMoveBatch) + Send + Sync + 'static,
{
    let _ = CALLBACK.set(Box::new(on_key));
    let _ = MOUSE_MOVE_CB.set(Box::new(on_mouse_move));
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_win_raw_device_id_is_stable_and_extracts_vendor() {
        let p1 = r"\\?\HID#VID_046D&PID_C548&MI_01&Col01#8&1234abcd&0&0000#{378de44c-56ef-11d1-bc8c-00a0c91405dd}";
        let p2 = r"\\?\HID#VID_046D&PID_C548&MI_01&Col01#8&1234abcd&0&0000#{aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee}";
        let d1 = parse_win_raw_device_id(p1, true);
        let d2 = parse_win_raw_device_id(p2, true);
        assert_eq!(d1.id, d2.id);
        assert!(d1.id.starts_with("ms_"));
        assert_eq!(d1.kind, "mouse");
        assert_eq!(d1.vid_pid, "046D:C548");
        assert_eq!(d1.name, "Logitech (046D:C548)");

        let kb = parse_win_raw_device_id(r"\\?\HID#VID_3434&PID_0151#7&2222#{884b96c3-56ef-11d1-bc8c-00a0c91405dd}", false);
        assert!(kb.id.starts_with("kb_"));
        assert_eq!(kb.kind, "keyboard");
        assert_eq!(kb.name, "Keychron (3434:0151)");
    }
}
