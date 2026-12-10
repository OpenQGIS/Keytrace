mod keys;
mod monitor;
mod platform;
mod store;
mod updater;

use keys::{is_standalone_action_vk, KeyPressEvent, ShortcutSpec};
use monitor::{compute_overlay_pos, find_display_at_point, resolve_monitor, DisplayDescriptor};
use serde::Serialize;
use std::process::Command;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use store::{DailyTrackFile, MergeStatsResult, MonthlyDeviceShard, OsdConfig, Snapshot, Store};
use tauri::image::Image;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, Rect, RunEvent, State, WebviewUrl,
    WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

pub(crate) struct AppState {
    pub(crate) store: Arc<Store>,
    osd_enabled: AtomicBool,
    osd_menu_item: std::sync::OnceLock<CheckMenuItem<tauri::Wry>>,
    pub(crate) quitting: AtomicBool,
    popover_last_hidden_ms: AtomicU64,
    popover_visible: AtomicBool,
    main_creating: AtomicBool,
    popover_creating: AtomicBool,
    overlay_creating: AtomicBool,
    last_overlay_pos: std::sync::Mutex<Option<(i32, i32)>>,
    last_shortcut_toggle_ms: AtomicU64,
    last_topmost_reinforce_ms: AtomicU64,
    shortcut_recording: AtomicBool,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[derive(Debug, Clone, Serialize)]
struct TickPayload {
    day: String,
    hour: usize,
    hour_count: u64,
    vk: u16,
    is_mouse: bool,
    total: u64,
    mouse_total: u64,
    key_count: u64,
}

#[derive(Debug, Clone, Serialize)]
struct PlatformInfo {
    os: String,
    is_mac: bool,
    has_permission: bool,
    osd_enabled: bool,
    autostart: bool,
    version: String,
}

#[tauri::command]
fn get_snapshot(state: State<'_, Arc<AppState>>) -> Snapshot {
    state.store.snapshot()
}

#[tauri::command]
fn get_osd_config(state: State<'_, Arc<AppState>>) -> OsdConfig {
    state.store.osd_config()
}

#[tauri::command]
fn get_platform_info(app: AppHandle, state: State<'_, Arc<AppState>>) -> PlatformInfo {
    PlatformInfo {
        os: std::env::consts::OS.to_string(),
        is_mac: cfg!(target_os = "macos"),
        has_permission: platform::has_input_permission(),
        osd_enabled: state.osd_enabled.load(Ordering::SeqCst),
        autostart: app.autolaunch().is_enabled().unwrap_or(false),
        version: app.package_info().version.to_string(),
    }
}

#[tauri::command]
fn set_layout(layout: String, state: State<'_, Arc<AppState>>) -> bool {
    state.store.set_layout(&layout)
}

#[tauri::command]
fn set_mouse_layout(layout: String, state: State<'_, Arc<AppState>>) -> bool {
    state.store.set_mouse_layout(&layout)
}

fn osd_accent_hex(state: &AppState) -> String {
    let (r, g, b) = state.store.accent_rgb();
    format!("#{r:02X}{g:02X}{b:02X}")
}

#[tauri::command]
fn get_osd_accent(state: State<'_, Arc<AppState>>) -> String {
    osd_accent_hex(&state)
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
fn set_preferences(
    lang: Option<String>,
    font: Option<String>,
    theme: Option<String>,
    palette: Option<String>,
    custom_color: Option<String>,
    radius: Option<String>,
    sensitivity: Option<String>,
    key_style: Option<String>,
    show_counts: Option<bool>,
    track_mouse: Option<bool>,
    auto_check_update: Option<bool>,
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) {
    let color_changed = palette.is_some() || custom_color.is_some();
    state.store.set_preferences(
        lang,
        font,
        theme,
        palette,
        custom_color,
        radius,
        sensitivity,
        key_style,
        show_counts,
        track_mouse,
        auto_check_update,
    );
    if color_changed {
        refresh_themed_icons(&app, &state);
        if app.get_webview_window("overlay").is_some() {
            let _ = app.emit_to("overlay", "keytrace://osd-accent", osd_accent_hex(&state));
        }
    }
}

#[derive(Debug, Clone, Serialize)]
struct MonitorInfo {
    id: String,
    name: String,
    is_primary: bool,
    width: u32,
    height: u32,
}

fn collect_display_descriptors(app: &AppHandle) -> Vec<DisplayDescriptor> {
    let primary_key = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| (*m.position(), *m.size()));
    let monitors = app.available_monitors().unwrap_or_default();
    monitors
        .into_iter()
        .enumerate()
        .map(|(idx, m)| {
            let pos = *m.position();
            let size = *m.size();
            let work = m.work_area();
            let scale = m.scale_factor();
            let is_primary = primary_key.map_or(idx == 0, |pk| pk == (pos, size));
            let raw_name = m.name().cloned().unwrap_or_default();
            let (hw_id, name) =
                platform::hardware_display_id(&raw_name, pos.x, pos.y, scale, idx);
            DisplayDescriptor {
                hw_id,
                legacy_index: idx,
                name,
                is_primary,
                scale_factor: scale,
                pos_x: pos.x,
                pos_y: pos.y,
                width: size.width,
                height: size.height,
                work_x: work.position.x,
                work_y: work.position.y,
                work_w: work.size.width,
                work_h: work.size.height,
            }
        })
        .collect()
}

#[tauri::command]
fn list_monitors(app: AppHandle) -> Vec<MonitorInfo> {
    collect_display_descriptors(&app)
        .into_iter()
        .map(|d| {
            let (lw, lh) = d.logical_size();
            MonitorInfo {
                id: d.hw_id,
                name: d.name,
                is_primary: d.is_primary,
                width: lw,
                height: lh,
            }
        })
        .collect()
}

#[tauri::command]
fn set_shortcut_recording(recording: bool, state: State<'_, Arc<AppState>>) {
    state.shortcut_recording.store(recording, Ordering::SeqCst);
}

#[tauri::command]
async fn set_osd_config(
    config: OsdConfig,
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<OsdConfig, String> {
    let cfg = state.store.set_osd(config);
    let osd_on = state.osd_enabled.load(Ordering::SeqCst);
    platform::set_password_guard_enabled((osd_on && cfg.hide_in_password) || state.store.track_cursor_path());
    if osd_on {
        if let Some(win) = app.get_webview_window("overlay") {
            platform::configure_overlay_window(&win, cfg.always_on_fullscreen);
        }
        reposition_overlay(&app, &state, &cfg, true);
        let _ = app.emit_to("overlay", "keytrace://osd-config", &cfg);
    }
    Ok(cfg)
}

#[tauri::command]
async fn toggle_osd(
    enabled: bool,
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    set_overlay_enabled(&app, &state, enabled);
    Ok(state.osd_enabled.load(Ordering::SeqCst))
}

#[tauri::command]
fn set_autostart(enabled: bool, app: AppHandle) -> bool {
    let manager = app.autolaunch();
    let res = if enabled {
        manager.enable()
    } else {
        manager.disable()
    };
    if res.is_ok() {
        enabled
    } else {
        manager.is_enabled().unwrap_or(false)
    }
}

#[tauri::command]
fn merge_stats_json(
    content: String,
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<MergeStatsResult, String> {
    let res = state.store.merge_stats_json(&content)?;
    let _ = app.emit_to("popover", "keytrace://popover-refresh", true);
    Ok(res)
}

#[tauri::command]
fn export_backup_zip(state: State<'_, Arc<AppState>>) -> Result<Vec<u8>, String> {
    state.store.export_backup_zip()
}

#[tauri::command]
fn merge_backup_zip(
    bytes: Vec<u8>,
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<MergeStatsResult, String> {
    let res = state.store.merge_backup_zip(&bytes)?;
    let _ = app.emit_to("popover", "keytrace://popover-refresh", true);
    Ok(res)
}

#[tauri::command]
fn merge_backup_bundle(
    stats_json: Option<String>,
    track_jsons: Vec<String>,
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<MergeStatsResult, String> {
    let mut res = match stats_json {
        Some(raw) => match state.store.merge_stats_json(&raw) {
            Ok(r) => r,
            Err(_) if !track_jsons.is_empty() => store::MergeStatsResult {
                added_days: 0,
                merged_days: 0,
                added_keys: 0,
                added_mouse: 0,
                merged_track_days: 0,
            },
            Err(e) => return Err(e),
        },
        None => store::MergeStatsResult {
            added_days: 0,
            merged_days: 0,
            added_keys: 0,
            added_mouse: 0,
            merged_track_days: 0,
        },
    };
    let track_days = state.store.merge_track_files(&track_jsons);
    res.merged_track_days = track_days;
    if res.added_days == 0 && res.merged_days == 0 && res.merged_track_days == 0 {
        return Err("所选目录中未找到有效的统计或轨迹数据".into());
    }
    let _ = app.emit_to("popover", "keytrace://popover-refresh", true);
    Ok(res)
}

#[tauri::command]
fn open_data_folder(state: State<'_, Arc<AppState>>) {
    let dir = state.store.data_dir();
    let _ = std::fs::create_dir_all(&dir);
    #[cfg(windows)]
    let _ = Command::new("explorer").arg(&dir).spawn();
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(&dir).spawn();
}

#[tauri::command]
fn open_style_folder(state: State<'_, Arc<AppState>>) {
    let dir = state.store.style_dir();
    let _ = std::fs::create_dir_all(&dir);
    #[cfg(windows)]
    let _ = Command::new("explorer").arg(&dir).spawn();
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(&dir).spawn();
}

#[tauri::command]
fn open_fonts_folder(state: State<'_, Arc<AppState>>) {
    let dir = state.store.fonts_dir();
    let _ = std::fs::create_dir_all(&dir);
    #[cfg(windows)]
    let _ = Command::new("explorer").arg(&dir).spawn();
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(&dir).spawn();
}

#[tauri::command]
fn open_layouts_folder(state: State<'_, Arc<AppState>>) {
    let dir = state.store.layouts_dir();
    let _ = std::fs::create_dir_all(&dir);
    #[cfg(windows)]
    let _ = Command::new("explorer").arg(&dir).spawn();
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(&dir).spawn();
}

#[tauri::command]
fn list_custom_fonts(state: State<'_, Arc<AppState>>) -> Vec<String> {
    let dir = state.store.fonts_dir();
    let mut out = Vec::new();
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_file() {
                if let Some(ext) = p.extension().and_then(|e| e.to_str()) {
                    if matches!(ext.to_ascii_lowercase().as_str(), "ttf" | "otf" | "woff2" | "woff")
                    {
                        if let Some(name) = p.file_name().and_then(|n| n.to_str()) {
                            out.push(name.to_string());
                        }
                    }
                }
            }
        }
    }
    out.sort();
    out
}

#[tauri::command]
fn load_custom_font(name: String, state: State<'_, Arc<AppState>>) -> Result<Vec<u8>, String> {
    if name.contains("..") || name.contains('/') || name.contains('\\') {
        return Err("Invalid font filename".into());
    }
    let path = state.store.fonts_dir().join(&name);
    std::fs::read(&path).map_err(|e| e.to_string())
}

#[tauri::command]
fn open_mice_folder(state: State<'_, Arc<AppState>>) {
    let dir = state.store.mice_dir();
    let _ = std::fs::create_dir_all(&dir);
    #[cfg(windows)]
    let _ = Command::new("explorer").arg(&dir).spawn();
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(&dir).spawn();
}

#[tauri::command]
fn set_track_cursor_path(enabled: bool, state: State<'_, Arc<AppState>>) -> bool {
    let val = state.store.set_track_cursor_path(enabled);
    platform::set_track_path_enabled(val);
    let osd_on = state.osd_enabled.load(Ordering::SeqCst);
    let hide_pwd = state.store.osd_config().hide_in_password;
    platform::set_password_guard_enabled((osd_on && hide_pwd) || val);
    val
}

#[tauri::command]
fn update_input_device(
    id: String,
    alias: String,
    dpi: u64,
    state: State<'_, Arc<AppState>>,
) -> bool {
    state.store.update_input_device(&id, &alias, dpi)
}

#[tauri::command]
fn get_device_month_stats(month: String, state: State<'_, Arc<AppState>>) -> MonthlyDeviceShard {
    state.store.get_device_month_stats(&month)
}

#[tauri::command]
fn get_daily_tracks(day: String, state: State<'_, Arc<AppState>>) -> DailyTrackFile {
    state.store.get_daily_tracks(&day)
}

#[tauri::command]
fn clear_daily_tracks(day: String, state: State<'_, Arc<AppState>>) {
    state.store.clear_daily_tracks(&day);
}

#[tauri::command]
fn open_tracks_folder(state: State<'_, Arc<AppState>>) {
    let dir = state.store.tracks_dir();
    let _ = std::fs::create_dir_all(&dir);
    #[cfg(windows)]
    let _ = Command::new("explorer").arg(&dir).spawn();
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(&dir).spawn();
}

#[tauri::command]
fn export_mouse_template(state: State<'_, Arc<AppState>>) -> Result<String, String> {
    state.store.export_default_mouse()
}

#[tauri::command]
fn list_custom_mice(state: State<'_, Arc<AppState>>) -> Vec<(String, String)> {
    let dir = state.store.mice_dir();
    let mut out = Vec::new();
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_file() {
                let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("");
                if ext.eq_ignore_ascii_case("svg") || ext.eq_ignore_ascii_case("json") {
                    if let (Some(stem), Ok(content)) = (
                        p.file_stem().and_then(|s| s.to_str()),
                        std::fs::read_to_string(&p),
                    ) {
                        out.push((stem.to_string(), content));
                    }
                }
            }
        }
    }
    out.sort_by(|a, b| a.0.cmp(&b.0));
    out
}

#[tauri::command]
fn list_custom_layouts(state: State<'_, Arc<AppState>>) -> Vec<String> {
    let dir = state.store.layouts_dir();
    let mut out = Vec::new();
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_file()
                && p.extension()
                    .and_then(|e| e.to_str())
                    .map(|e| e.eq_ignore_ascii_case("json"))
                    .unwrap_or(false)
            {
                if let Ok(content) = std::fs::read_to_string(&p) {
                    out.push(content);
                }
            }
        }
    }
    out
}

#[tauri::command]
fn export_layout_template(state: State<'_, Arc<AppState>>) -> Result<String, String> {
    let dir = state.store.layouts_dir();
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let target = dir.join("custom-hhkb.json");
    let sample = r#"{
  "id": "custom-hhkb",
  "name": "HHKB 60",
  "gaps": {},
  "rows": [
    "Esc 1 2 3 4 5 6 7 8 9 0 - = \\ `",
    "Tab:1.5 Q W E R T Y U I O P [ ] Backspace:1.5",
    "LCtrl:1.75 A S D F G H J K L ; ' Enter:2.25",
    "LShift:2.25 Z X C V B N M , . / RShift:1.75 Fn",
    "_:1.5 LAlt LWin:1.5 Space:6 RWin:1.5 RAlt _:2.5"
  ]
}
"#;
    std::fs::write(&target, sample).map_err(|e| e.to_string())?;

    let modular_target = dir.join("custom-75-modular.json");
    let modular_sample = r#"{
  "id": "custom-75-modular",
  "name": "75% 模组示例（旋钮 / 小屏 / 滚轮 / 铭牌）",
  "keys": [
    { "id": "Esc", "x": 0, "y": 0 },
    { "id": "F1", "x": 1.25, "y": 0 }, { "id": "F2", "x": 2.25, "y": 0 }, { "id": "F3", "x": 3.25, "y": 0 }, { "id": "F4", "x": 4.25, "y": 0 },
    { "id": "F5", "x": 5.5, "y": 0 }, { "id": "F6", "x": 6.5, "y": 0 }, { "id": "F7", "x": 7.5, "y": 0 }, { "id": "F8", "x": 8.5, "y": 0 },
    { "id": "F9", "x": 9.75, "y": 0 }, { "id": "F10", "x": 10.75, "y": 0 }, { "id": "F11", "x": 11.75, "y": 0 }, { "id": "F12", "x": 12.75, "y": 0 },
    { "id": "Knob", "kind": "knob", "x": 14.5, "y": 0, "w": 1.25, "h": 1.25, "vks": [173, 174, 175] },

    { "id": "`", "x": 0, "y": 1.25 }, { "id": "1", "x": 1, "y": 1.25 }, { "id": "2", "x": 2, "y": 1.25 }, { "id": "3", "x": 3, "y": 1.25 },
    { "id": "4", "x": 4, "y": 1.25 }, { "id": "5", "x": 5, "y": 1.25 }, { "id": "6", "x": 6, "y": 1.25 }, { "id": "7", "x": 7, "y": 1.25 },
    { "id": "8", "x": 8, "y": 1.25 }, { "id": "9", "x": 9, "y": 1.25 }, { "id": "0", "x": 10, "y": 1.25 }, { "id": "-", "x": 11, "y": 1.25 },
    { "id": "=", "x": 12, "y": 1.25 }, { "id": "Backspace", "x": 13, "y": 1.25, "w": 2 },
    { "id": "OLED", "kind": "screen", "x": 15.25, "y": 1.25, "w": 1.5, "h": 1 },

    { "id": "Tab", "x": 0, "y": 2.25, "w": 1.5 }, { "id": "Q", "x": 1.5, "y": 2.25 }, { "id": "W", "x": 2.5, "y": 2.25 }, { "id": "E", "x": 3.5, "y": 2.25 },
    { "id": "R", "x": 4.5, "y": 2.25 }, { "id": "T", "x": 5.5, "y": 2.25 }, { "id": "Y", "x": 6.5, "y": 2.25 }, { "id": "U", "x": 7.5, "y": 2.25 },
    { "id": "I", "x": 8.5, "y": 2.25 }, { "id": "O", "x": 9.5, "y": 2.25 }, { "id": "P", "x": 10.5, "y": 2.25 }, { "id": "[", "x": 11.5, "y": 2.25 },
    { "id": "]", "x": 12.5, "y": 2.25 }, { "id": "\\", "x": 13.5, "y": 2.25, "w": 1.5 },
    { "id": "Roller", "kind": "roller", "dir": "h", "x": 15.25, "y": 2.35, "w": 1.5, "h": 0.55, "vks": [174, 175] },

    { "id": "Caps", "x": 0, "y": 3.25, "w": 1.75 }, { "id": "A", "x": 1.75, "y": 3.25 }, { "id": "S", "x": 2.75, "y": 3.25 }, { "id": "D", "x": 3.75, "y": 3.25 },
    { "id": "F", "x": 4.75, "y": 3.25 }, { "id": "G", "x": 5.75, "y": 3.25 }, { "id": "H", "x": 6.75, "y": 3.25 }, { "id": "J", "x": 7.75, "y": 3.25 },
    { "id": "K", "x": 8.75, "y": 3.25 }, { "id": "L", "x": 9.75, "y": 3.25 }, { "id": ";", "x": 10.75, "y": 3.25 }, { "id": "'", "x": 11.75, "y": 3.25 },
    { "id": "Enter", "x": 12.75, "y": 3.25, "w": 2.25 },
    { "id": "Badge", "kind": "badge", "label": "KEYTRACE", "x": 15.25, "y": 3.25, "w": 1.5, "h": 1 },

    { "id": "LShift", "x": 0, "y": 4.25, "w": 2.25 }, { "id": "Z", "x": 2.25, "y": 4.25 }, { "id": "X", "x": 3.25, "y": 4.25 }, { "id": "C", "x": 4.25, "y": 4.25 },
    { "id": "V", "x": 5.25, "y": 4.25 }, { "id": "B", "x": 6.25, "y": 4.25 }, { "id": "N", "x": 7.25, "y": 4.25 }, { "id": "M", "x": 8.25, "y": 4.25 },
    { "id": ",", "x": 9.25, "y": 4.25 }, { "id": ".", "x": 10.25, "y": 4.25 }, { "id": "/", "x": 11.25, "y": 4.25 }, { "id": "RShift", "x": 12.25, "y": 4.25, "w": 1.75 },
    { "id": "Up", "x": 14.25, "y": 4.25 },

    { "id": "LCtrl", "x": 0, "y": 5.25, "w": 1.25 }, { "id": "LWin", "x": 1.25, "y": 5.25, "w": 1.25 }, { "id": "LAlt", "x": 2.5, "y": 5.25, "w": 1.25 },
    { "id": "Space", "x": 3.75, "y": 5.25, "w": 6.25 },
    { "id": "RAlt", "x": 10, "y": 5.25 }, { "id": "Fn", "x": 11, "y": 5.25 }, { "id": "RCtrl", "x": 12, "y": 5.25 },
    { "id": "Left", "x": 13.25, "y": 5.25 }, { "id": "Down", "x": 14.25, "y": 5.25 }, { "id": "Right", "x": 15.25, "y": 5.25 }
  ]
}
"#;
    let _ = std::fs::write(&modular_target, modular_sample);
    #[cfg(windows)]
    let _ = Command::new("explorer").arg(&dir).spawn();
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(&dir).spawn();
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
fn save_custom_layout(
    id: String,
    content: String,
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    let clean: String = id
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
        .take(48)
        .collect();
    let clean = clean.trim_matches('-').to_string();
    if clean.is_empty() {
        return Err("Invalid layout ID".into());
    }
    // Validate JSON syntax before writing
    let _: serde_json::Value = serde_json::from_str(&content).map_err(|e| format!("Invalid JSON: {e}"))?;
    let dir = state.store.layouts_dir();
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let target = dir.join(format!("{clean}.json"));
    std::fs::write(&target, content).map_err(|e| e.to_string())?;
    Ok(clean)
}

#[tauri::command]
fn save_custom_mouse(
    id: String,
    content: String,
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    let clean: String = id
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
        .take(48)
        .collect();
    let clean = clean.trim_matches('-').to_string();
    if clean.is_empty() {
        return Err("Invalid mouse layout ID".into());
    }
    let _: serde_json::Value = serde_json::from_str(&content).map_err(|e| format!("Invalid JSON: {e}"))?;
    let dir = state.store.mice_dir();
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let target = dir.join(format!("{clean}.json"));
    std::fs::write(&target, content).map_err(|e| e.to_string())?;
    Ok(clean)
}

#[tauri::command]
fn open_mac_permission_settings() {
    platform::open_permission_settings();
}

#[tauri::command]
async fn open_main_from_popover(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    hide_popover_window(&app, &state);
    open_main_window(&app);
    Ok(())
}

#[tauri::command]
async fn hide_popover(app: AppHandle, state: State<'_, Arc<AppState>>) -> Result<(), String> {
    hide_popover_window(&app, &state);
    Ok(())
}

#[tauri::command]
fn quit_app(app: AppHandle, state: State<'_, Arc<AppState>>) {
    state.quitting.store(true, Ordering::SeqCst);
    state.store.flush_now();
    app.exit(0);
}

/// Generate a crisp 64x64 RGBA icon tinted with the active accent color (Windows).
/// Uses 5 pre-rendered anti-aliased semantic layer masks from `icon/icon.svg`:
/// [top, light, dark1, dark2, logo(white)].
#[cfg(not(target_os = "macos"))]
fn render_themed_icon(r: u8, g: u8, b: u8) -> Image<'static> {
    const SIZE: u32 = 64;
    const MASKS: &[u8] = include_bytes!("../icons/tray_masks.bin");

    let tr = r as f32;
    let tg = g as f32;
    let tb = b as f32;

    // Derive 4-tone sculpted keycap shades matching the original #80cc28 proportions
    let lr = tr + (255.0 - tr) * 0.60;
    let lg = tg + (255.0 - tg) * 0.60;
    let lb = tb + (255.0 - tb) * 0.60;

    let luma = 0.299 * tr + 0.587 * tg + 0.114 * tb;
    let d1r = (tr + (luma - tr) * 0.35) * 0.93;
    let d1g = (tg + (luma - tg) * 0.35) * 0.93;
    let d1b = (tb + (luma - tb) * 0.35) * 0.93;

    let d2r = d1r * 0.76;
    let d2g = d1g * 0.76;
    let d2b = d1b * 0.76;

    let px_count = (SIZE * SIZE) as usize;
    let mut rgba = vec![0u8; px_count * 4];

    for i in 0..px_count {
        let base = i * 5;
        let w_top = MASKS[base] as f32 / 255.0;
        let w_light = MASKS[base + 1] as f32 / 255.0;
        let w_dark1 = MASKS[base + 2] as f32 / 255.0;
        let w_dark2 = MASKS[base + 3] as f32 / 255.0;
        let w_logo = MASKS[base + 4] as f32 / 255.0;

        let a_sum = w_top + w_light + w_dark1 + w_dark2 + w_logo;
        if a_sum <= 1e-6 {
            continue;
        }
        let inv_a = 1.0 / a_sum;
        let pr = (w_top * tr + w_light * lr + w_dark1 * d1r + w_dark2 * d2r + w_logo * 255.0) * inv_a;
        let pg = (w_top * tg + w_light * lg + w_dark1 * d1g + w_dark2 * d2g + w_logo * 255.0) * inv_a;
        let pb = (w_top * tb + w_light * lb + w_dark1 * d1b + w_dark2 * d2b + w_logo * 255.0) * inv_a;

        let out = i * 4;
        rgba[out] = pr.round().clamp(0.0, 255.0) as u8;
        rgba[out + 1] = pg.round().clamp(0.0, 255.0) as u8;
        rgba[out + 2] = pb.round().clamp(0.0, 255.0) as u8;
        rgba[out + 3] = (a_sum.min(1.0) * 255.0).round().clamp(0.0, 255.0) as u8;
    }

    Image::new_owned(rgba, SIZE, SIZE)
}

#[cfg(not(target_os = "macos"))]
fn refresh_themed_icons(app: &AppHandle, state: &AppState) {
    let (r, g, b) = state.store.accent_rgb();
    let icon = render_themed_icon(r, g, b);
    if let Some(tray) = app.tray_by_id("main-tray") {
        let _ = tray.set_icon(Some(icon.clone()));
    }
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_icon(icon);
    }
}

#[cfg(target_os = "macos")]
fn refresh_themed_icons(_app: &AppHandle, _state: &AppState) {}

/// Generate a crisp 36x36 (@2x Retina) monochrome layered-opacity template keyboard icon for macOS menu bar.
/// Uses pure black with layered alpha from `icon/keyboard.svg` so macOS automatically tints it pure white/black.
#[cfg(target_os = "macos")]
fn render_mac_template_icon() -> Image<'static> {
    const SIZE: u32 = 36;
    const ALPHA: &[u8] = include_bytes!("../icons/mac_tray_alpha.bin");
    let mut rgba = vec![0u8; (SIZE * SIZE * 4) as usize];
    for (i, &a) in ALPHA.iter().enumerate() {
        rgba[i * 4 + 3] = a;
    }
    Image::new_owned(rgba, SIZE, SIZE)
}

#[cfg(target_os = "macos")]
fn set_mac_dock_visible(app: &AppHandle, visible: bool) {
    let policy = if visible {
        tauri::ActivationPolicy::Regular
    } else {
        tauri::ActivationPolicy::Accessory
    };
    let _ = app.set_activation_policy(policy);
}

#[cfg(not(target_os = "macos"))]
fn set_mac_dock_visible(_app: &AppHandle, _visible: bool) {}

const POPOVER_W: f64 = 328.0;
const POPOVER_H: f64 = 462.0;

#[derive(Debug, Clone, Serialize)]
struct PopoverAnchorPayload {
    edge: String,
    arrow_x: f64,
}

fn position_popover_near_tray(app: &AppHandle, win: &tauri::WebviewWindow, rect: Rect) {
    let monitor = app
        .available_monitors()
        .ok()
        .and_then(|list| {
            let p_pos = rect.position.to_physical::<i32>(1.0);
            list.into_iter().find(|m| {
                let mp = m.position();
                let ms = m.size();
                p_pos.x >= mp.x
                    && p_pos.x < mp.x + ms.width as i32
                    && p_pos.y >= mp.y
                    && p_pos.y < mp.y + ms.height as i32
            })
        })
        .or_else(|| app.primary_monitor().ok().flatten());

    let scale = monitor
        .as_ref()
        .map(|m| m.scale_factor())
        .or_else(|| win.scale_factor().ok())
        .unwrap_or(1.0);

    let (mx, my, mw, mh) = monitor
        .as_ref()
        .map(|m| {
            let p = m.position();
            let s = m.size();
            (p.x, p.y, s.width as i32, s.height as i32)
        })
        .unwrap_or((0, 0, 1920, 1080));

    let icon_pos = rect.position.to_physical::<i32>(scale);
    let icon_size = rect.size.to_physical::<u32>(scale);
    let win_w = (POPOVER_W * scale).round() as i32;
    let win_h = (POPOVER_H * scale).round() as i32;
    let margin = (10.0 * scale).round() as i32;

    let icon_cx = icon_pos.x + (icon_size.width as i32) / 2;
    let min_x = mx + margin;
    let max_x = (mx + mw - win_w - margin).max(min_x);
    let x = (icon_cx - win_w / 2).clamp(min_x, max_x);

    // Determine whether tray icon sits in top bar (macOS) or bottom taskbar (Windows)
    let is_top = icon_pos.y < my + mh / 2;
    let y = if is_top {
        icon_pos.y + icon_size.height as i32 + (2.0 * scale).round() as i32
    } else {
        (icon_pos.y - win_h - (2.0 * scale).round() as i32).max(my + margin)
    };

    let _ = win.set_size(tauri::LogicalSize::new(POPOVER_W, POPOVER_H));
    let _ = win.set_position(PhysicalPosition::new(x, y));

    let arrow_x = ((icon_cx - x) as f64 / scale).clamp(28.0, POPOVER_W - 28.0);
    let edge = if is_top { "top" } else { "bottom" }.to_string();
    let _ = app.emit_to("popover", "keytrace://popover-anchor", PopoverAnchorPayload { edge, arrow_x });
}

fn hide_popover_window(app: &AppHandle, state: &Arc<AppState>) {
    state.popover_visible.store(false, Ordering::SeqCst);
    state.popover_last_hidden_ms.store(now_ms(), Ordering::SeqCst);
    if let Some(pop) = app.get_webview_window("popover") {
        let _ = pop.hide();
    }
}

fn toggle_popover_window(app: &AppHandle, rect: Rect) {
    let Some(state) = app.try_state::<Arc<AppState>>() else {
        return;
    };
    let state = Arc::clone(state.inner());

    let last_hidden = state.popover_last_hidden_ms.load(Ordering::SeqCst);
    if now_ms().saturating_sub(last_hidden) < 250 {
        return;
    }

    if let Some(win) = app.get_webview_window("popover") {
        let is_vis = state.popover_visible.load(Ordering::SeqCst)
            || win.is_visible().unwrap_or(false);
        if is_vis {
            hide_popover_window(app, &state);
            return;
        }
        position_popover_near_tray(app, &win, rect);
        let _ = win.show();
        let _ = win.set_focus();
        state.popover_visible.store(true, Ordering::SeqCst);
        let _ = app.emit_to("popover", "keytrace://popover-refresh", true);
        return;
    }

    if state
        .popover_creating
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return;
    }

    let build_res = WebviewWindowBuilder::new(app, "popover", WebviewUrl::App("popover.html".into()))
        .title("Keytrace Quick")
        .inner_size(POPOVER_W, POPOVER_H)
        .transparent(true)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .shadow(false)
        .visible(false)
        .build();

    state.popover_creating.store(false, Ordering::SeqCst);

    if let Ok(win) = build_res {
        position_popover_near_tray(app, &win, rect);
        let _ = win.show();
        let _ = win.set_focus();
        state.popover_visible.store(true, Ordering::SeqCst);
    }
}

/// Spawn `toggle_popover_window` on a worker thread so `WebviewWindowBuilder::build()`
/// never deadlocks WebView2 when invoked from Windows tray event handlers.
fn spawn_toggle_popover_window(app: AppHandle, rect: Rect) {
    std::thread::spawn(move || {
        toggle_popover_window(&app, rect);
    });
}

fn open_main_window(app: &AppHandle) {
    set_mac_dock_visible(app, true);
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        return;
    }

    let state = app.try_state::<Arc<AppState>>().map(|s| Arc::clone(s.inner()));
    if let Some(ref st) = state {
        if st
            .main_creating
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_err()
        {
            return;
        }
    }

    let builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
        .title("Keytrace")
        .inner_size(1120.0, 680.0)
        .min_inner_size(860.0, 540.0)
        .center()
        .decorations(true)
        .resizable(true);

    let build_res = builder.build();
    if let Some(ref st) = state {
        st.main_creating.store(false, Ordering::SeqCst);
    }

    if let Ok(win) = build_res {
        #[cfg(not(target_os = "macos"))]
        {
            let (r, g, b) = state
                .as_ref()
                .map(|st| st.store.accent_rgb())
                .unwrap_or((128, 204, 40));
            let _ = win.set_icon(render_themed_icon(r, g, b));
        }
        #[cfg(target_os = "macos")]
        let _ = win;
    }
}

/// Spawn `open_main_window` on a worker thread so `WebviewWindowBuilder::build()`
/// never deadlocks WebView2 when invoked from Windows menu/event handlers.
fn spawn_open_main_window(app: AppHandle) {
    std::thread::spawn(move || {
        open_main_window(&app);
    });
}

const OVERLAY_W: f64 = 560.0;
const OVERLAY_H: f64 = 320.0;

fn calc_overlay_pos(app: &AppHandle, cfg: &OsdConfig) -> (i32, i32) {
    let displays = collect_display_descriptors(app);
    let cursor_idx = if cfg.monitor == "cursor" {
        #[cfg(target_os = "macos")]
        {
            let primary_scale = displays
                .iter()
                .find(|d| d.is_primary)
                .map(|d| d.scale_factor)
                .unwrap_or(1.0);
            app.cursor_position().ok().and_then(|pos| {
                find_display_at_point(
                    &displays,
                    pos.x / primary_scale,
                    pos.y / primary_scale,
                    true,
                )
            })
        }
        #[cfg(not(target_os = "macos"))]
        {
            app.cursor_position()
                .ok()
                .and_then(|pos| find_display_at_point(&displays, pos.x, pos.y, false))
        }
    } else {
        None
    };

    let Some(mon) = resolve_monitor(&displays, &cfg.monitor, cursor_idx) else {
        return ((1920 - OVERLAY_W as i32) / 2, 1080 - OVERLAY_H as i32);
    };

    compute_overlay_pos(mon, &cfg.position, OVERLAY_W, OVERLAY_H, cfg!(target_os = "macos"))
}

fn reposition_overlay(app: &AppHandle, state: &Arc<AppState>, cfg: &OsdConfig, force: bool) {
    if let Some(win) = app.get_webview_window("overlay") {
        let (x, y) = calc_overlay_pos(app, cfg);
        let mut last = state.last_overlay_pos.lock().unwrap();
        if !force && *last == Some((x, y)) {
            return;
        }
        *last = Some((x, y));
        drop(last);
        #[cfg(target_os = "macos")]
        let _ = win.set_position(tauri::LogicalPosition::new(x as f64, y as f64));
        #[cfg(not(target_os = "macos"))]
        let _ = win.set_position(PhysicalPosition::new(x, y));
        let _ = win.set_size(tauri::LogicalSize::new(OVERLAY_W, OVERLAY_H));
    }
}

fn set_overlay_enabled(app: &AppHandle, state: &Arc<AppState>, enabled: bool) {
    if enabled {
        if app.get_webview_window("overlay").is_some() {
            state.osd_enabled.store(true, Ordering::SeqCst);
        } else {
            if state
                .overlay_creating
                .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
                .is_err()
            {
                return;
            }
            let cfg = state.store.osd_config();
            let build_res =
                WebviewWindowBuilder::new(app, "overlay", WebviewUrl::App("overlay.html".into()))
                    .title("Keytrace OSD")
                    .inner_size(OVERLAY_W, OVERLAY_H)
                    .transparent(true)
                    .decorations(false)
                    .always_on_top(true)
                    .skip_taskbar(true)
                    .focusable(false)
                    .resizable(false)
                    .shadow(false)
                    .build();
            state.overlay_creating.store(false, Ordering::SeqCst);
            match build_res {
                Ok(win) => {
                    let _ = win.set_ignore_cursor_events(true);
                    platform::configure_overlay_window(&win, cfg.always_on_fullscreen);
                    reposition_overlay(app, state, &cfg, true);
                    state.osd_enabled.store(true, Ordering::SeqCst);
                }
                Err(e) => {
                    eprintln!("[Keytrace] failed to create overlay window: {e}");
                    state.osd_enabled.store(false, Ordering::SeqCst);
                }
            }
        }
    } else {
        state.osd_enabled.store(false, Ordering::SeqCst);
        *state.last_overlay_pos.lock().unwrap() = None;
        if let Some(win) = app.get_webview_window("overlay") {
            let _ = win.destroy();
        }
    }
    let final_state = state.osd_enabled.load(Ordering::SeqCst);
    let hide_pwd = state.store.osd_config().hide_in_password;
    platform::set_password_guard_enabled((final_state && hide_pwd) || state.store.track_cursor_path());
    if let Some(item) = state.osd_menu_item.get() {
        let _ = item.set_checked(final_state);
    }
    let _ = app.emit_to("main", "keytrace://osd-state", final_state);
    let _ = app.emit_to("popover", "keytrace://osd-state", final_state);
}

fn handle_key_event(app: &AppHandle, state: &Arc<AppState>, ev: KeyPressEvent) {
    if ev.is_mouse && !state.store.track_mouse() {
        return;
    }
    if !ev.tap_only {
        let added = state.store.add_with_device(ev.vk, ev.device.as_ref());

        let main_open = app.get_webview_window("main").is_some();
        let popover_open = state.popover_visible.load(Ordering::Relaxed);

        if main_open || popover_open {
            let payload = TickPayload {
                day: added.day,
                hour: added.hour,
                hour_count: added.hour_count,
                vk: ev.vk,
                is_mouse: added.is_mouse,
                total: added.total,
                mouse_total: added.mouse_total,
                key_count: added.key_count,
            };
            if main_open {
                let _ = app.emit_to("main", "keytrace://tick", payload.clone());
            }
            if popover_open {
                let _ = app.emit_to("popover", "keytrace://tick", payload);
            }
        }
    }

    let cfg = state.store.osd_config();

    // Global shortcut to toggle OSD quickly (debounced 300ms, skipped while recording a new shortcut)
    if !cfg.toggle_shortcut.is_empty()
        && !state.shortcut_recording.load(Ordering::Relaxed)
        && ShortcutSpec::parse(&cfg.toggle_shortcut).is_some_and(|spec| spec.matches(&ev))
    {
        let now = now_ms();
        let prev = state.last_shortcut_toggle_ms.load(Ordering::Relaxed);
        if now.saturating_sub(prev) >= 300 {
            state.last_shortcut_toggle_ms.store(now, Ordering::Relaxed);
            let next = !state.osd_enabled.load(Ordering::SeqCst);
            let app_clone = app.clone();
            let state_clone = Arc::clone(state);
            std::thread::spawn(move || {
                set_overlay_enabled(&app_clone, &state_clone, next);
            });
        }
        return;
    }

    if state.osd_enabled.load(Ordering::SeqCst) {
        if let Some(win) = app.get_webview_window("overlay") {
            // Privacy guard: suppress OSD display when focused inside a password / secure input field
            if cfg.hide_in_password && platform::is_password_input_active() {
                return;
            }
            let should_show = if ev.is_mouse {
                cfg.show_mouse
            } else if ev.tap_only {
                cfg.show_tap_mod
            } else if cfg.mode == "all" {
                !ev.is_modifier
            } else {
                !ev.is_modifier
                    && (ev.modifiers.has_shortcut_mod() || is_standalone_action_vk(ev.vk))
            };
            if should_show {
                if cfg.monitor == "cursor" {
                    reposition_overlay(app, state, &cfg, false);
                }
                if cfg.always_on_fullscreen {
                    let now = now_ms();
                    let prev = state.last_topmost_reinforce_ms.load(Ordering::Relaxed);
                    if now.saturating_sub(prev) >= 500 {
                        state.last_topmost_reinforce_ms.store(now, Ordering::Relaxed);
                        platform::reinforce_overlay_topmost(&win);
                    }
                }
                let _ = app.emit_to("overlay", "keytrace://osd", &ev);
            }
        }
    }
}

pub fn run() {
    let store = Store::open();
    let state = Arc::new(AppState {
        store,
        osd_enabled: AtomicBool::new(false),
        osd_menu_item: std::sync::OnceLock::new(),
        quitting: AtomicBool::new(false),
        popover_last_hidden_ms: AtomicU64::new(0),
        popover_visible: AtomicBool::new(false),
        main_creating: AtomicBool::new(false),
        popover_creating: AtomicBool::new(false),
        overlay_creating: AtomicBool::new(false),
        last_overlay_pos: std::sync::Mutex::new(None),
        last_shortcut_toggle_ms: AtomicU64::new(0),
        last_topmost_reinforce_ms: AtomicU64::new(0),
        shortcut_recording: AtomicBool::new(false),
    });

    let background_only = std::env::args().any(|a| a == "--background");
    let state_for_setup = Arc::clone(&state);
    let state_for_run = Arc::clone(&state);

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            spawn_open_main_window(app.clone());
        }))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--background"]),
        ))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(state)
        .invoke_handler(tauri::generate_handler![
            get_snapshot,
            get_osd_config,
            get_osd_accent,
            list_monitors,
            set_shortcut_recording,
            get_platform_info,
            set_layout,
            set_mouse_layout,
            set_preferences,
            set_osd_config,
            toggle_osd,
            set_autostart,
            merge_stats_json,
            export_backup_zip,
            merge_backup_zip,
            merge_backup_bundle,
            open_data_folder,
            open_style_folder,
            open_fonts_folder,
            open_layouts_folder,
            open_mice_folder,
            list_custom_fonts,
            load_custom_font,
            list_custom_layouts,
            list_custom_mice,
            export_mouse_template,
            export_layout_template,
            save_custom_layout,
            save_custom_mouse,
            set_track_cursor_path,
            update_input_device,
            get_device_month_stats,
            get_daily_tracks,
            clear_daily_tracks,
            open_tracks_folder,
            open_mac_permission_settings,
            open_main_from_popover,
            hide_popover,
            quit_app,
            updater::check_update,
            updater::download_and_install_update,
            updater::open_release_page,
        ])
        .setup(move |app| {
            let handle = app.handle().clone();

            let version_label = format!("Keytrace v{}", env!("CARGO_PKG_VERSION"));
            let version_item = MenuItem::with_id(app, "version", &version_label, false, None::<&str>)?;
            let open_item = MenuItem::with_id(app, "open", "打开 Keytrace", true, None::<&str>)?;
            let osd_item =
                CheckMenuItem::with_id(app, "osd", "录屏按键显示 (OSD)", true, false, None::<&str>)?;
            let autostart_enabled = app.autolaunch().is_enabled().unwrap_or(false);
            let autostart_item = CheckMenuItem::with_id(
                app,
                "autostart",
                "开机自动启动",
                true,
                autostart_enabled,
                None::<&str>,
            )?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出 Keytrace", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[
                    &version_item,
                    &open_item,
                    &sep1,
                    &osd_item,
                    &sep2,
                    &autostart_item,
                    &quit_item,
                ],
            )?;

            let _ = state_for_setup.osd_menu_item.set(osd_item.clone());
            let autostart_clone = autostart_item.clone();
            let state_menu = Arc::clone(&state_for_setup);

            let tray_builder = TrayIconBuilder::with_id("main-tray");
            #[cfg(target_os = "macos")]
            let tray_builder = tray_builder.icon_templated(render_mac_template_icon());
            #[cfg(not(target_os = "macos"))]
            let tray_builder = {
                let (r, g, b) = state_for_setup.store.accent_rgb();
                tray_builder.icon(render_themed_icon(r, g, b))
            };

            let tray_builder = tray_builder
                .menu(&menu)
                .tooltip(format!("{} — 离线键鼠热力统计与录屏浮层", version_label))
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        rect,
                        ..
                    } = event
                    {
                        spawn_toggle_popover_window(tray.app_handle().clone(), rect);
                    }
                })
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "open" => spawn_open_main_window(app.clone()),
                    "osd" => {
                        let next = !state_menu.osd_enabled.load(Ordering::SeqCst);
                        let app_clone = app.clone();
                        let state_clone = Arc::clone(&state_menu);
                        std::thread::spawn(move || {
                            set_overlay_enabled(&app_clone, &state_clone, next);
                        });
                    }
                    "autostart" => {
                        let manager = app.autolaunch();
                        let next = !manager.is_enabled().unwrap_or(false);
                        let res = if next {
                            manager.enable()
                        } else {
                            manager.disable()
                        };
                        if res.is_ok() {
                            let _ = autostart_clone.set_checked(next);
                        }
                    }
                    "quit" => {
                        state_menu.quitting.store(true, Ordering::SeqCst);
                        state_menu.store.flush_now();
                        app.exit(0);
                    }
                    _ => {}
                });

            tray_builder.build(app)?;

            let handle_listener = handle.clone();
            let state_listener = Arc::clone(&state_for_setup);
            platform::load_device_rules(&state_for_setup.store.devices_style_dir());
            let track_on = state_for_setup.store.track_cursor_path();
            platform::set_track_path_enabled(track_on);
            platform::set_password_guard_enabled(track_on);
            platform::start_password_guard();
            let state_move = Arc::clone(&state_listener);
            platform::start_listener(
                move |ev| {
                    handle_key_event(&handle_listener, &state_listener, ev);
                },
                move |batch| {
                    if state_move.store.track_mouse() {
                        state_move.store.add_mouse_distance(
                            batch.dist_dp,
                            batch.raw_dist,
                            batch.device.as_ref(),
                        );
                    }
                    if !batch.samples.is_empty() && state_move.store.track_cursor_path() {
                        state_move.store.append_track_samples(&batch.samples);
                    }
                },
            );

            if !background_only {
                open_main_window(&handle);
            } else {
                set_mac_dock_visible(&handle, false);
            }

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Keytrace");

    app.run(move |app_handle, event| match event {
        RunEvent::WindowEvent { label, event, .. } => match event {
            WindowEvent::Focused(false) if label == "popover" => {
                hide_popover_window(app_handle, &state_for_run);
            }
            WindowEvent::CloseRequested { api, .. } if label == "popover" => {
                api.prevent_close();
                hide_popover_window(app_handle, &state_for_run);
            }
            WindowEvent::Destroyed if label == "popover" => {
                state_for_run.popover_visible.store(false, Ordering::SeqCst);
            }
            WindowEvent::Destroyed if label == "main" => {
                set_mac_dock_visible(app_handle, false);
            }
            _ => {}
        },
        RunEvent::ExitRequested { api, .. } => {
            if !state_for_run.quitting.load(Ordering::SeqCst) {
                api.prevent_exit();
            } else {
                state_for_run.store.flush_now();
            }
        }
        RunEvent::Exit => {
            state_for_run.store.flush_now();
        }
        _ => {}
    });
}
