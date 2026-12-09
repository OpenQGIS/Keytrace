use super::{fnv1a_64, lookup_extra_mouse_btn, lookup_hidpp_cid, vendor_name};
use crate::keys::{
    is_modifier_vk, vk_to_osd_label, InputDeviceMeta, KeyPressEvent, ModifierTapTracker, Modifiers,
    MouseMoveBatch, TrackSample, MOUSE_HWHEEL_LEFT, MOUSE_HWHEEL_RIGHT, MOUSE_LEFT, MOUSE_MIDDLE,
    MOUSE_RIGHT, MOUSE_WHEEL_DOWN, MOUSE_WHEEL_UP, MOUSE_X1, MOUSE_X2,
};
use crate::monitor::format_mac_hw_id;
use core_foundation::array::{CFArray, CFArrayRef};
use core_foundation::base::{kCFAllocatorDefault, CFAllocatorRef, CFType, CFTypeRef, TCFType};
use core_foundation::dictionary::CFDictionary;
use core_foundation::number::CFNumber;
use core_foundation::runloop::{kCFRunLoopCommonModes, CFRunLoop, CFRunLoopRef};
use core_foundation::string::{CFString, CFStringRef};
use core_graphics::display::{
    CGDirectDisplayID, CGDisplayBounds, CGGetActiveDisplayList, CGRect,
};
use core_graphics::event::{
    CGEventFlags, CGEventTap, CGEventTapLocation, CGEventTapOptions, CGEventTapPlacement,
    CGEventType, EventField,
};
use std::collections::{HashMap, HashSet};
use std::ffi::{c_char, c_void};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;

type IOHIDManagerRef = *mut c_void;
type IOHIDDeviceRef = *mut c_void;
type IOHIDValueRef = *mut c_void;
type IOReturn = i32;
type IOOptionBits = u32;
const K_IOHID_OPTIONS_TYPE_NONE: IOOptionBits = 0;

static TRACK_PATH_ENABLED: AtomicBool = AtomicBool::new(false);

pub fn set_track_path_enabled(enabled: bool) {
    TRACK_PATH_ENABLED.store(enabled, Ordering::Relaxed);
}

#[link(name = "Carbon", kind = "framework")]
extern "C" {
    fn IsSecureEventInputEnabled() -> u8;
}

#[link(name = "IOKit", kind = "framework")]
extern "C" {
    fn IOHIDManagerCreate(allocator: CFAllocatorRef, options: IOOptionBits) -> IOHIDManagerRef;
    fn IOHIDManagerSetDeviceMatchingMultiple(manager: IOHIDManagerRef, multiple: CFArrayRef);
    fn IOHIDManagerRegisterDeviceMatchingCallback(
        manager: IOHIDManagerRef,
        callback: extern "C" fn(*mut c_void, IOReturn, *mut c_void, IOHIDDeviceRef),
        context: *mut c_void,
    );
    fn IOHIDManagerRegisterInputValueCallback(
        manager: IOHIDManagerRef,
        callback: extern "C" fn(*mut c_void, IOReturn, *mut c_void, IOHIDValueRef),
        context: *mut c_void,
    );
    fn IOHIDManagerScheduleWithRunLoop(
        manager: IOHIDManagerRef,
        run_loop: CFRunLoopRef,
        run_loop_mode: CFStringRef,
    );
    fn IOHIDManagerOpen(manager: IOHIDManagerRef, options: IOOptionBits) -> IOReturn;
    fn IOHIDDeviceGetProperty(device: IOHIDDeviceRef, key: CFStringRef) -> CFTypeRef;
    fn IOHIDDeviceConformsTo(device: IOHIDDeviceRef, usage_page: u32, usage: u32) -> u8;
    fn IOHIDValueGetElement(value: IOHIDValueRef) -> *mut c_void;
    fn IOHIDValueGetBytePtr(value: IOHIDValueRef) -> *const u8;
    fn IOHIDValueGetLength(value: IOHIDValueRef) -> isize;
    fn IOHIDValueGetIntegerValue(value: IOHIDValueRef) -> isize;
    fn IOHIDElementGetDevice(element: *mut c_void) -> IOHIDDeviceRef;
    fn IOHIDElementGetUsagePage(element: *mut c_void) -> u32;
    fn IOHIDElementGetUsage(element: *mut c_void) -> u32;
}

extern "C" {
    fn CGPreflightListenEventAccess() -> bool;
    fn CGRequestListenEventAccess() -> bool;
    fn CGDisplayVendorNumber(display: CGDirectDisplayID) -> u32;
    fn CGDisplayModelNumber(display: CGDirectDisplayID) -> u32;
    fn CGDisplaySerialNumber(display: CGDirectDisplayID) -> u32;
    fn CGDisplayUnitNumber(display: CGDirectDisplayID) -> u32;
    fn CGDisplayPixelsWide(display: CGDirectDisplayID) -> usize;
    fn CGDisplayPixelsHigh(display: CGDirectDisplayID) -> usize;
    fn CGDisplayIsBuiltin(display: CGDirectDisplayID) -> u32;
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

pub(crate) fn build_mac_device_meta(
    vid: u32,
    pid: u32,
    product: &str,
    location_id: u32,
    serial: &str,
    is_mouse: bool,
) -> InputDeviceMeta {
    let kind = if is_mouse { "mouse" } else { "keyboard" }.to_string();
    let prefix = if is_mouse { "ms" } else { "kb" };
    let clean_prod = product.trim();
    let clean_serial = serial.trim();
    let sig = format!(
        "{prefix}:{vid:04X}:{pid:04X}:{location_id:08X}:{clean_serial}:{}",
        clean_prod.to_ascii_uppercase()
    );
    let hash = fnv1a_64(sig.as_bytes());
    let id = format!("{prefix}_{:08x}", (hash & 0xffff_ffff) as u32);

    let vid_pid = if vid > 0 && pid > 0 {
        format!("{vid:04X}:{pid:04X}")
    } else {
        String::new()
    };

    let name = if !clean_prod.is_empty() {
        if !vid_pid.is_empty() {
            format!("{clean_prod} ({vid_pid})")
        } else {
            clean_prod.to_string()
        }
    } else if !vid_pid.is_empty() {
        let vid_hex = format!("{vid:04X}");
        match vendor_name(&vid_hex) {
            Some(brand) => format!("{brand} ({vid_pid})"),
            None => format!("{} ({vid_pid})", if is_mouse { "Mouse" } else { "Keyboard" }),
        }
    } else {
        format!("{} ({})", if is_mouse { "Mouse" } else { "Keyboard" }, &id[3..7])
    };

    InputDeviceMeta {
        id,
        kind,
        name,
        vid_pid,
    }
}

unsafe fn hid_prop_u32(device: IOHIDDeviceRef, key: &str) -> u32 {
    let cf_key = CFString::new(key);
    let ptr = IOHIDDeviceGetProperty(device, cf_key.as_concrete_TypeRef());
    if ptr.is_null() {
        return 0;
    }
    let val = CFType::wrap_under_get_rule(ptr);
    val.downcast::<CFNumber>()
        .and_then(|n| n.to_i64())
        .map(|v| v as u32)
        .unwrap_or(0)
}

unsafe fn hid_prop_string(device: IOHIDDeviceRef, key: &str) -> String {
    let cf_key = CFString::new(key);
    let ptr = IOHIDDeviceGetProperty(device, cf_key.as_concrete_TypeRef());
    if ptr.is_null() {
        return String::new();
    }
    let val = CFType::wrap_under_get_rule(ptr);
    val.downcast::<CFString>()
        .map(|s| s.to_string())
        .unwrap_or_default()
}

pub(crate) fn parse_logi_hidpp_diverted_cids(report: &[u8]) -> Option<Vec<u16>> {
    let payload = if report.len() == 20 && report[0] == 0x11 {
        &report[1..]
    } else if report.len() == 19 {
        report
    } else {
        return None;
    };
    // Logitech HID++ 2.0 reprogControlsV4 divertedButtonsEvent:
    // payload[0] = devIdx (0xFF BT or 0x01..=0x06 receiver), payload[2] = 0x00 (event func 0)
    if !(payload[0] == 0xFF || (1..=6).contains(&payload[0])) || payload[2] != 0x00 {
        return None;
    }
    let mut cids = Vec::new();
    for chunk in payload[3..payload.len().min(11)].chunks_exact(2) {
        let cid = u16::from_be_bytes([chunk[0], chunk[1]]);
        if cid == 0 {
            break;
        }
        cids.push(cid);
    }
    Some(cids)
}

#[derive(Default)]
struct ActiveHidDevices {
    cache: HashMap<usize, (bool, InputDeviceMeta)>,
    last_keyboard: Option<InputDeviceMeta>,
    last_mouse: Option<InputDeviceMeta>,
    active_cids: HashMap<usize, HashSet<u16>>,
    on_key: Option<Arc<dyn Fn(KeyPressEvent) + Send + Sync>>,
}

impl ActiveHidDevices {
    unsafe fn resolve_device(&mut self, dev: IOHIDDeviceRef) -> Option<(bool, InputDeviceMeta)> {
        if dev.is_null() {
            return None;
        }
        let key = dev as usize;
        if let Some(entry) = self.cache.get(&key) {
            return Some(entry.clone());
        }
        let is_mouse = IOHIDDeviceConformsTo(dev, 0x01, 0x02) != 0
            || IOHIDDeviceConformsTo(dev, 0x01, 0x01) != 0;
        let is_kb = IOHIDDeviceConformsTo(dev, 0x01, 0x06) != 0
            || IOHIDDeviceConformsTo(dev, 0x01, 0x07) != 0
            || IOHIDDeviceConformsTo(dev, 0x0C, 0x01) != 0;
        if !is_mouse && !is_kb {
            return None;
        }
        let vid = hid_prop_u32(dev, "VendorID");
        let pid = hid_prop_u32(dev, "ProductID");
        let loc = hid_prop_u32(dev, "LocationID");
        let prod = hid_prop_string(dev, "Product");
        let serial = hid_prop_string(dev, "SerialNumber");
        let meta = build_mac_device_meta(vid, pid, &prod, loc, &serial, is_mouse);
        if self.cache.len() > 128 {
            self.cache.clear();
        }
        self.cache.insert(key, (is_mouse, meta.clone()));
        Some((is_mouse, meta))
    }

    unsafe fn on_device_matched(&mut self, dev: IOHIDDeviceRef) {
        if let Some((is_mouse, meta)) = self.resolve_device(dev) {
            if is_mouse {
                if self.last_mouse.is_none() {
                    self.last_mouse = Some(meta);
                }
            } else if self.last_keyboard.is_none() {
                self.last_keyboard = Some(meta);
            }
        }
    }

    unsafe fn on_input_value(&mut self, dev: IOHIDDeviceRef, value: IOHIDValueRef) {
        let meta_opt = if let Some((is_mouse, meta)) = self.resolve_device(dev) {
            if is_mouse {
                self.last_mouse = Some(meta.clone());
                Some(meta)
            } else {
                self.last_keyboard = Some(meta);
                None
            }
        } else {
            None
        };

        let elem = IOHIDValueGetElement(value);
        if elem.is_null() {
            return;
        }
        let up = IOHIDElementGetUsagePage(elem);
        if up == 0x0C {
            let u = IOHIDElementGetUsage(elem);
            let vk = match u {
                0xE9 => Some(0xAFu16), // Volume Up
                0xEA => Some(0xAEu16), // Volume Down
                0xE2 => Some(0xADu16), // Mute
                _ => None,
            };
            if let Some(vk) = vk {
                if IOHIDValueGetIntegerValue(value) != 0 {
                    if let Some(cb) = &self.on_key {
                        let dev_meta = meta_opt.or_else(|| self.last_keyboard.clone());
                        cb(KeyPressEvent {
                            vk,
                            label: vk_to_osd_label(vk, true),
                            is_modifier: false,
                            is_mouse: false,
                            tap_only: false,
                            modifiers: Modifiers::default(),
                            is_mac: true,
                            device: dev_meta,
                        });
                    }
                }
            }
            return;
        }
        if up != 0xFF43 {
            return;
        }
        let len = IOHIDValueGetLength(value);
        let ptr = IOHIDValueGetBytePtr(value);
        if ptr.is_null() || len < 19 || len > 32 {
            return;
        }
        let report = std::slice::from_raw_parts(ptr, len as usize);
        if let Some(cids) = parse_logi_hidpp_diverted_cids(report) {
            let vid_pid = meta_opt
                .as_ref()
                .map(|m| m.vid_pid.as_str())
                .unwrap_or("");
            let prev = self.active_cids.entry(dev as usize).or_default();
            let mut newly_pressed = Vec::new();
            for &cid in &cids {
                if !prev.contains(&cid) {
                    if let Some(vk) = lookup_hidpp_cid(vid_pid, cid) {
                        newly_pressed.push(vk);
                    }
                }
            }
            prev.clear();
            prev.extend(cids);
            if !newly_pressed.is_empty() {
                if let Some(cb) = &self.on_key {
                    let dev_meta = meta_opt.or_else(|| self.last_mouse.clone());
                    for vk in newly_pressed {
                        cb(KeyPressEvent {
                            vk,
                            label: vk_to_osd_label(vk, true),
                            is_modifier: false,
                            is_mouse: true,
                            tap_only: false,
                            modifiers: Modifiers::default(),
                            is_mac: true,
                            device: dev_meta.clone(),
                        });
                    }
                }
            }
        }
    }
}

extern "C" fn hid_device_matched_cb(
    ctx: *mut c_void,
    _res: IOReturn,
    _sender: *mut c_void,
    device: IOHIDDeviceRef,
) {
    if ctx.is_null() || device.is_null() {
        return;
    }
    unsafe {
        let state = &*(ctx as *const Mutex<ActiveHidDevices>);
        if let Ok(mut guard) = state.lock() {
            guard.on_device_matched(device);
        }
    }
}

extern "C" fn hid_input_value_cb(
    ctx: *mut c_void,
    _res: IOReturn,
    _sender: *mut c_void,
    value: IOHIDValueRef,
) {
    if ctx.is_null() || value.is_null() {
        return;
    }
    unsafe {
        let elem = IOHIDValueGetElement(value);
        if elem.is_null() {
            return;
        }
        let dev = IOHIDElementGetDevice(elem);
        if dev.is_null() {
            return;
        }
        let state = &*(ctx as *const Mutex<ActiveHidDevices>);
        if let Ok(mut guard) = state.lock() {
            guard.on_input_value(dev, value);
        }
    }
}

unsafe fn start_hid_manager_on_current_loop(hid_state: Arc<Mutex<ActiveHidDevices>>) {
    let mgr = IOHIDManagerCreate(kCFAllocatorDefault, K_IOHID_OPTIONS_TYPE_NONE);
    if mgr.is_null() {
        return;
    }
    let make_match = |page: i32, usage: i32| {
        let k_page = CFString::new("DeviceUsagePage");
        let k_usage = CFString::new("DeviceUsage");
        let v_page = CFNumber::from(page);
        let v_usage = CFNumber::from(usage);
        CFDictionary::from_CFType_pairs(&[
            (k_page.as_CFType(), v_page.as_CFType()),
            (k_usage.as_CFType(), v_usage.as_CFType()),
        ])
    };
    let matches = CFArray::from_CFTypes(&[
        make_match(0x01, 0x06).as_CFType(), // Keyboard
        make_match(0x01, 0x07).as_CFType(), // Keypad
        make_match(0x01, 0x02).as_CFType(), // Mouse
        make_match(0x01, 0x01).as_CFType(), // Pointer / Trackpad
        make_match(0x0C, 0x01).as_CFType(), // Consumer Control (Volume roller / Media keys)
    ]);
    IOHIDManagerSetDeviceMatchingMultiple(mgr, matches.as_concrete_TypeRef());

    let ctx = Arc::into_raw(hid_state) as *mut c_void;
    IOHIDManagerRegisterDeviceMatchingCallback(mgr, hid_device_matched_cb, ctx);
    IOHIDManagerRegisterInputValueCallback(mgr, hid_input_value_cb, ctx);
    IOHIDManagerScheduleWithRunLoop(
        mgr,
        CFRunLoop::get_current().as_concrete_TypeRef(),
        kCFRunLoopCommonModes,
    );
    let _ = IOHIDManagerOpen(mgr, K_IOHID_OPTIONS_TYPE_NONE);
}

fn find_mac_display(x: f64, y: f64) -> Option<(String, String, CGRect, u32, u32)> {
    let mut ids = [0u32; 16];
    let mut count: u32 = 0;
    let ok = unsafe { CGGetActiveDisplayList(ids.len() as u32, ids.as_mut_ptr(), &mut count) == 0 };
    if !ok || count == 0 {
        return None;
    }
    let slice = &ids[..(count as usize).min(ids.len())];
    let matched = slice
        .iter()
        .enumerate()
        .find(|(_, &did)| {
            let b = unsafe { CGDisplayBounds(did) };
            x >= b.origin.x
                && x <= b.origin.x + b.size.width
                && y >= b.origin.y
                && y <= b.origin.y + b.size.height
        })
        .or_else(|| slice.first().map(|d| (0, d)));

    matched.map(|(idx, &did)| {
        let bounds = unsafe { CGDisplayBounds(did) };
        let (vendor, model, serial, unit, px_w, px_h, builtin) = unsafe {
            (
                CGDisplayVendorNumber(did),
                CGDisplayModelNumber(did),
                CGDisplaySerialNumber(did),
                CGDisplayUnitNumber(did),
                CGDisplayPixelsWide(did) as u32,
                CGDisplayPixelsHigh(did) as u32,
                CGDisplayIsBuiltin(did) != 0,
            )
        };
        let hw_id = format_mac_hw_id(vendor, model, serial, unit);
        let name = if builtin {
            "Built-in Display".to_string()
        } else {
            format!("Display {}", idx + 1)
        };
        let w = if px_w > 0 { px_w } else { bounds.size.width.max(1.0) as u32 };
        let h = if px_h > 0 { px_h } else { bounds.size.height.max(1.0) as u32 };
        (hw_id, name, bounds, w, h)
    })
}

struct MoveAccumulator {
    device: Option<InputDeviceMeta>,
    raw_dist: f64,
    dist_dp: f64,
    last_cursor: Option<(f64, f64)>,
    last_track_pt: Option<(f64, f64)>,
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

    fn flush(&mut self, cb: &Arc<dyn Fn(MouseMoveBatch) + Send + Sync>) {
        let dp = self.dist_dp.round() as u64;
        let raw = self.raw_dist.round() as u64;
        let samples = std::mem::take(&mut self.samples);
        self.dist_dp = 0.0;
        self.raw_dist = 0.0;
        self.last_flush = Instant::now();
        if dp > 0 || raw > 0 || !samples.is_empty() {
            cb(MouseMoveBatch {
                device: self.device.clone(),
                dist_dp: dp,
                raw_dist: raw,
                samples,
            });
        }
    }

    fn record(
        &mut self,
        dev: Option<InputDeviceMeta>,
        dx: i64,
        dy: i64,
        loc_x: f64,
        loc_y: f64,
        cb: &Arc<dyn Fn(MouseMoveBatch) + Send + Sync>,
    ) {
        let dev_changed = match (&self.device, &dev) {
            (Some(a), Some(b)) => a.id != b.id,
            (None, Some(_)) => true,
            _ => false,
        };
        if dev_changed {
            self.flush(cb);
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
            if let Some((lx, ly)) = self.last_cursor {
                let sdx = loc_x - lx;
                let sdy = loc_y - ly;
                if sdx != 0.0 || sdy != 0.0 {
                    let dp = sdx.hypot(sdy);
                    if dp < 1200.0 {
                        self.dist_dp += dp;
                    }
                }
            }
            self.last_cursor = Some((loc_x, loc_y));

            if TRACK_PATH_ENABLED.load(Ordering::Relaxed) && !is_password_input_active() {
                let moved_enough = match self.last_track_pt {
                    None => true,
                    Some((tx, ty)) => (loc_x - tx).hypot(loc_y - ty) >= 8.0,
                };
                if moved_enough {
                    if let Some((mon_id, mon_name, bounds, w, h)) = find_mac_display(loc_x, loc_y) {
                        let bw = bounds.size.width.max(1.0);
                        let bh = bounds.size.height.max(1.0);
                        let u = (((loc_x - bounds.origin.x) / bw).clamp(0.0, 1.0) * 1000.0).round() as u16;
                        let v = (((loc_y - bounds.origin.y) / bh).clamp(0.0, 1.0) * 1000.0).round() as u16;
                        let dt_ms = now.duration_since(self.last_track_time).as_millis().min(60_000) as u16;
                        self.last_track_pt = Some((loc_x, loc_y));
                        self.last_track_time = now;
                        if self.samples.len() < 2000 {
                            self.samples.push(TrackSample {
                                monitor_id: mon_id,
                                monitor_name: mon_name,
                                width: w,
                                height: h,
                                u,
                                v,
                                dt_ms,
                            });
                        }
                    }
                }
            }
        }

        if now.duration_since(self.last_flush).as_millis() >= 2000 {
            self.flush(cb);
        }
    }
}

pub fn start_listener<F, M>(on_key: F, on_mouse_move: M)
where
    F: Fn(KeyPressEvent) + Send + Sync + 'static,
    M: Fn(MouseMoveBatch) + Send + Sync + 'static,
{
    let cb = Arc::new(on_key);
    let move_cb: Arc<dyn Fn(MouseMoveBatch) + Send + Sync> = Arc::new(on_mouse_move);
    let pressed = Arc::new(Mutex::new(HashSet::<u16>::new()));
    let tap_tracker = Arc::new(Mutex::new(ModifierTapTracker::default()));
    let hid_devices = Arc::new(Mutex::new(ActiveHidDevices {
        on_key: Some(Arc::clone(&cb) as Arc<dyn Fn(KeyPressEvent) + Send + Sync>),
        ..Default::default()
    }));
    let move_acc = Arc::new(Mutex::new(MoveAccumulator::new()));

    std::thread::spawn(move || {
        let cb_clone = Arc::clone(&cb);
        let move_cb_clone = Arc::clone(&move_cb);
        let pressed_clone = Arc::clone(&pressed);
        let tap_clone = Arc::clone(&tap_tracker);
        let hid_for_tap = Arc::clone(&hid_devices);
        let acc_clone = Arc::clone(&move_acc);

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
                CGEventType::MouseMoved,
                CGEventType::LeftMouseDragged,
                CGEventType::RightMouseDragged,
                CGEventType::OtherMouseDragged,
            ],
            move |_proxy, etype, event| {
                let flags = event.get_flags();
                let mods = flags_to_modifiers(flags);

                match etype {
                    CGEventType::MouseMoved
                    | CGEventType::LeftMouseDragged
                    | CGEventType::RightMouseDragged
                    | CGEventType::OtherMouseDragged => {
                        let dx = event.get_integer_value_field(EventField::MOUSE_EVENT_DELTA_X);
                        let dy = event.get_integer_value_field(EventField::MOUSE_EVENT_DELTA_Y);
                        let loc = event.location();
                        let dev = hid_for_tap
                            .lock()
                            .ok()
                            .and_then(|g| g.last_mouse.clone());
                        if let Ok(mut acc) = acc_clone.lock() {
                            acc.record(dev, dx, dy, loc.x, loc.y, &move_cb_clone);
                        }
                    }
                    CGEventType::LeftMouseDown => {
                        tap_clone.lock().unwrap().on_mouse_down();
                        let dev = hid_for_tap.lock().ok().and_then(|g| g.last_mouse.clone());
                        cb_clone(KeyPressEvent {
                            vk: MOUSE_LEFT,
                            label: vk_to_osd_label(MOUSE_LEFT, true),
                            is_modifier: false,
                            is_mouse: true,
                            tap_only: false,
                            modifiers: mods,
                            is_mac: true,
                            device: dev,
                        });
                    }
                    CGEventType::RightMouseDown => {
                        tap_clone.lock().unwrap().on_mouse_down();
                        let dev = hid_for_tap.lock().ok().and_then(|g| g.last_mouse.clone());
                        cb_clone(KeyPressEvent {
                            vk: MOUSE_RIGHT,
                            label: vk_to_osd_label(MOUSE_RIGHT, true),
                            is_modifier: false,
                            is_mouse: true,
                            tap_only: false,
                            modifiers: mods,
                            is_mac: true,
                            device: dev,
                        });
                    }
                    CGEventType::OtherMouseDown => {
                        let btn = event.get_integer_value_field(EventField::MOUSE_EVENT_BUTTON_NUMBER);
                        let dev = hid_for_tap.lock().ok().and_then(|g| g.last_mouse.clone());
                        let vk = match btn {
                            2 => MOUSE_MIDDLE,
                            3 => MOUSE_X1,
                            4 => MOUSE_X2,
                            other => {
                                let vp = dev.as_ref().map(|d| d.vid_pid.as_str()).unwrap_or("");
                                match lookup_extra_mouse_btn(vp, other) {
                                    Some(v) => v,
                                    None => return None,
                                }
                            }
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
                            device: dev,
                        });
                    }
                    CGEventType::ScrollWheel => {
                        let delta1 = event.get_integer_value_field(EventField::SCROLL_WHEEL_EVENT_DELTA_AXIS_1);
                        let delta2 = event.get_integer_value_field(EventField::SCROLL_WHEEL_EVENT_DELTA_AXIS_2);
                        let pt1 = event.get_integer_value_field(EventField::SCROLL_WHEEL_EVENT_POINT_DELTA_AXIS_1);
                        let pt2 = event.get_integer_value_field(EventField::SCROLL_WHEEL_EVENT_POINT_DELTA_AXIS_2);
                        let dev = hid_for_tap.lock().ok().and_then(|g| g.last_mouse.clone());
                        let eff1 = if delta1 != 0 { delta1 } else { pt1 };
                        let eff2 = if delta2 != 0 { delta2 } else { pt2 };
                        let vk = if eff1 > 0 {
                            MOUSE_WHEEL_UP
                        } else if eff1 < 0 {
                            MOUSE_WHEEL_DOWN
                        } else if eff2 > 0 {
                            MOUSE_HWHEEL_LEFT
                        } else if eff2 < 0 {
                            MOUSE_HWHEEL_RIGHT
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
                            device: dev,
                        });
                    }
                    CGEventType::KeyDown => {
                        let code = event.get_integer_value_field(EventField::KEYBOARD_EVENT_KEYCODE) as u16;
                        let is_repeat =
                            event.get_integer_value_field(EventField::KEYBOARD_EVENT_AUTOREPEAT) != 0;
                        if let Some(vk) = mac_keycode_to_vk(code) {
                            if !is_repeat {
                                let is_mod = is_modifier_vk(vk);
                                let count = pressed_clone.lock().unwrap().len();
                                tap_clone.lock().unwrap().on_key_down(vk, is_mod, count + 1);
                                let dev = hid_for_tap.lock().ok().and_then(|g| g.last_keyboard.clone());
                                cb_clone(KeyPressEvent {
                                    vk,
                                    label: vk_to_osd_label(vk, true),
                                    is_modifier: is_mod,
                                    is_mouse: false,
                                    tap_only: false,
                                    modifiers: mods,
                                    is_mac: true,
                                    device: dev,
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
                                    let dev = hid_for_tap.lock().ok().and_then(|g| g.last_keyboard.clone());
                                    cb_clone(KeyPressEvent {
                                        vk,
                                        label: vk_to_osd_label(vk, true),
                                        is_modifier: true,
                                        is_mouse: false,
                                        tap_only: false,
                                        modifiers: mods,
                                        is_mac: true,
                                        device: dev,
                                    });
                                }
                            } else {
                                set.remove(&vk);
                                drop(set);
                                if let Some(tap_vk) = tap_clone.lock().unwrap().on_key_up(vk) {
                                    let dev = hid_for_tap.lock().ok().and_then(|g| g.last_keyboard.clone());
                                    cb_clone(KeyPressEvent {
                                        vk: tap_vk,
                                        label: vk_to_osd_label(tap_vk, true),
                                        is_modifier: true,
                                        is_mouse: false,
                                        tap_only: true,
                                        modifiers: Modifiers::default(),
                                        is_mac: true,
                                        device: dev,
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
                start_hid_manager_on_current_loop(hid_devices);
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
/// Always dispatches to the main thread because AppKit requires NSWindow mutations on main thread.
pub fn configure_overlay_window(win: &tauri::WebviewWindow, always_on_fullscreen: bool) {
    let win_main = win.clone();
    let _ = win.run_on_main_thread(move || {
        if let Ok(ns_win) = win_main.ns_window() {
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
    });
}

/// Native macOS secure event input detection (password fields, sudo, 1Password, etc.).
pub fn is_password_input_active() -> bool {
    unsafe { IsSecureEventInputEnabled() != 0 }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn build_mac_device_meta_formats_product_and_stable_id() {
        let m1 = build_mac_device_meta(0x046D, 0xB034, "MX Master 3S", 0x14200000, "ABC123", true);
        let m2 = build_mac_device_meta(0x046D, 0xB034, "MX Master 3S", 0x14200000, "ABC123", true);
        let m3 = build_mac_device_meta(0x046D, 0xB034, "MX Master 3S", 0x14300000, "XYZ999", true);
        assert_eq!(m1.id, m2.id);
        assert_ne!(m1.id, m3.id);
        assert!(m1.id.starts_with("ms_"));
        assert_eq!(m1.kind, "mouse");
        assert_eq!(m1.vid_pid, "046D:B034");
        assert_eq!(m1.name, "MX Master 3S (046D:B034)");

        let kb = build_mac_device_meta(0x05AC, 0x0340, "", 0, "", false);
        assert!(kb.id.starts_with("kb_"));
        assert_eq!(kb.kind, "keyboard");
        assert_eq!(kb.name, "Apple (05AC:0340)");
    }

    #[test]
    fn parse_logi_hidpp_diverted_cids_handles_press_and_release() {
        let press_19 = [0xFF, 0x0D, 0x00, 0x01, 0xA0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        assert_eq!(parse_logi_hidpp_diverted_cids(&press_19), Some(vec![0x01A0]));

        let press_20 = [0x11, 0xFF, 0x0D, 0x00, 0x00, 0xC3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        assert_eq!(parse_logi_hidpp_diverted_cids(&press_20), Some(vec![0x00C3]));

        let release = [0xFF, 0x0D, 0x00, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        assert_eq!(parse_logi_hidpp_diverted_cids(&release), Some(vec![]));

        let non_button_evt = [0xFF, 0x0D, 0x10, 0xF6, 0x18, 0x01, 0xA1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        assert_eq!(parse_logi_hidpp_diverted_cids(&non_button_evt), None);
    }
}
