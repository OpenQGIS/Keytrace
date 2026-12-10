use crate::keys::{is_mouse_vk, InputDeviceMeta, TrackSample};
use chrono::{Local, Timelike};
use serde::{Deserialize, Serialize};
use std::collections::hash_map::RandomState;
use std::collections::{BTreeMap, HashSet};
use std::fs;
use std::hash::{BuildHasher, Hasher};
use std::io::{Cursor, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

const FLUSH_DELAY_SECS: u64 = 30;

fn is_zero(v: &u64) -> bool {
    *v == 0
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DayBucket {
    #[serde(default)]
    pub total: u64,
    #[serde(default)]
    pub mouse_total: u64,
    #[serde(default)]
    pub hours: [u64; 24],
    #[serde(default)]
    pub keys: BTreeMap<String, u64>,
    #[serde(default)]
    pub mouse: BTreeMap<String, u64>,
    #[serde(default, skip_serializing_if = "is_zero")]
    pub mouse_dist_dp: u64,
    #[serde(default, skip_serializing_if = "is_zero")]
    pub mouse_raw_dist: u64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct InputDeviceRecord {
    pub kind: String, // "keyboard" | "mouse"
    pub name: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub vid_pid: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub alias: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub layout: String,
    #[serde(default, skip_serializing_if = "is_zero")]
    pub dpi: u64,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub first_seen: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub last_seen: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DeviceDayStats {
    #[serde(default, skip_serializing_if = "is_zero")]
    pub total: u64,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub keys: BTreeMap<String, u64>,
    #[serde(default, skip_serializing_if = "is_zero")]
    pub dist_dp: u64,
    #[serde(default, skip_serializing_if = "is_zero")]
    pub raw_dist: u64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct MonthlyDeviceShard {
    pub month: String, // "YYYY-MM"
    #[serde(default)]
    pub days: BTreeMap<String, BTreeMap<String, DeviceDayStats>>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct TrackMonitor {
    pub id: String,
    pub name: String,
    pub width: u32,
    pub height: u32,
}

/// Stored in data/tracks/YYYY-MM.json (monthly shard, backward-compatible with legacy YYYY-MM-DD.json)
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DailyTrackFile {
    pub date: String,
    #[serde(default)]
    pub monitors: Vec<TrackMonitor>,
    /// Compact tuples: [monitor_index, u_0_1000, v_0_1000, dt_ms]
    #[serde(default)]
    pub points: Vec<[u16; 4]>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct MonthlyTrackShard {
    pub month: String,
    #[serde(default)]
    pub days: BTreeMap<String, DailyTrackFile>,
}

const MAX_DAILY_TRACK_POINTS: usize = 60_000;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OsdConfig {
    #[serde(default = "default_osd_mode")]
    pub mode: String, // "shortcuts" | "all"
    #[serde(default)]
    pub show_mouse: bool,
    #[serde(default = "default_osd_pos")]
    pub position: String, // "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"
    #[serde(default = "default_osd_monitor")]
    pub monitor: String, // "cursor" | "primary" | "hw:<id>" | "0" | "1" | ...
    #[serde(default = "default_osd_style")]
    pub style: String, // "dark" | "light" | "contrast"
    #[serde(default = "default_osd_size")]
    pub size: String, // "sm" | "md" | "lg"
    #[serde(default = "default_osd_duration")]
    pub duration_ms: u64,
    #[serde(default = "default_osd_lines")]
    pub max_lines: u8, // 1..=6 (1 = single line)
    #[serde(default = "default_osd_opacity")]
    pub opacity: u8, // 40..=100 (%)
    #[serde(default = "default_osd_edge")]
    pub edge_offset: u16, // 8..=160 (px)
    #[serde(default = "default_true")]
    pub show_tap_mod: bool,
    #[serde(default = "default_true")]
    pub merge_repeat: bool,
    #[serde(default = "default_true")]
    pub hide_in_password: bool,
    #[serde(default = "default_true")]
    pub always_on_fullscreen: bool,
    #[serde(default)]
    pub toggle_shortcut: String, // e.g. "Ctrl+Alt+O" or "" (disabled)
}

fn default_osd_mode() -> String { "shortcuts".into() }
fn default_osd_pos() -> String { "bottom-center".into() }
fn default_osd_monitor() -> String { "cursor".into() }
fn default_osd_style() -> String { "dark".into() }
fn default_osd_size() -> String { "md".into() }
fn default_osd_duration() -> u64 { 1500 }
fn default_osd_lines() -> u8 { 4 }
fn default_osd_opacity() -> u8 { 92 }
fn default_osd_edge() -> u16 { 28 }

impl Default for OsdConfig {
    fn default() -> Self {
        Self {
            mode: default_osd_mode(),
            show_mouse: false,
            position: default_osd_pos(),
            monitor: default_osd_monitor(),
            style: default_osd_style(),
            size: default_osd_size(),
            duration_ms: default_osd_duration(),
            max_lines: default_osd_lines(),
            opacity: default_osd_opacity(),
            edge_offset: default_osd_edge(),
            show_tap_mod: true,
            merge_repeat: true,
            hide_in_password: true,
            always_on_fullscreen: true,
            toggle_shortcut: String::new(),
        }
    }
}

/// Stored exclusively in style/config.json
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StyleConfig {
    #[serde(default = "default_layout")]
    pub layout: String,
    #[serde(default = "default_mouse_layout")]
    pub mouse_layout: String, // "default" | custom SVG mouse ID in style/mice/
    #[serde(default = "default_lang")]
    pub lang: String, // "auto" | "zh-CN" | "zh-TW" | "en" | "ja" | "ko" | "de" | "fr" | "es"
    #[serde(default = "default_font")]
    pub font: String, // "misans" | "serif" | "system" | "custom:<filename>"
    #[serde(default = "default_theme")]
    pub theme: String, // "auto" | "light" | "dark"
    #[serde(default = "default_palette")]
    pub palette: String, // "lime" | "terracotta" | "forest" | "slate" | "mono" | "custom"
    #[serde(default = "default_custom_color")]
    pub custom_color: String, // "#80CC28"
    #[serde(default = "default_normal")]
    pub radius: String, // "sharp" | "normal" | "soft"
    #[serde(default = "default_normal")]
    pub sensitivity: String, // "low" | "normal" | "high"
    #[serde(default = "default_key_style")]
    pub key_style: String, // "auto" | "win" | "mac-sym" | "mac-text"
    #[serde(default)]
    pub show_counts: bool,
    #[serde(default = "default_true")]
    pub track_mouse: bool,
    #[serde(default)]
    pub track_cursor_path: bool,
    #[serde(default)]
    pub auto_check_update: bool,
    #[serde(default)]
    pub osd: OsdConfig,
}

fn default_version() -> u32 { 3 }
fn default_layout() -> String {
    if cfg!(target_os = "macos") { "78-mac".into() } else { "68".into() }
}
fn default_mouse_layout() -> String { "default".into() }
fn default_lang() -> String { "auto".into() }
fn parse_hex_rgb(hex: &str) -> Option<(u8, u8, u8)> {
    let s = hex.strip_prefix('#').unwrap_or(hex);
    if s.len() != 6 {
        return None;
    }
    let r = u8::from_str_radix(&s[0..2], 16).ok()?;
    let g = u8::from_str_radix(&s[2..4], 16).ok()?;
    let b = u8::from_str_radix(&s[4..6], 16).ok()?;
    Some((r, g, b))
}

fn default_font() -> String { "misans".into() }
fn default_theme() -> String { "auto".into() }
fn default_palette() -> String { "lime".into() }
fn default_custom_color() -> String { "#80CC28".into() }
fn default_normal() -> String { "normal".into() }
fn default_key_style() -> String { "auto".into() }
fn default_true() -> bool { true }

impl Default for StyleConfig {
    fn default() -> Self {
        Self {
            layout: default_layout(),
            mouse_layout: default_mouse_layout(),
            lang: default_lang(),
            font: default_font(),
            theme: default_theme(),
            palette: default_palette(),
            custom_color: default_custom_color(),
            radius: default_normal(),
            sensitivity: default_normal(),
            key_style: default_key_style(),
            show_counts: false,
            track_mouse: true,
            track_cursor_path: false,
            auto_check_update: false,
            osd: OsdConfig::default(),
        }
    }
}

fn generate_device_id() -> String {
    let hi = {
        let mut h = RandomState::new().build_hasher();
        h.write_u8(0x4b);
        h.finish()
    };
    let lo = {
        let mut h = RandomState::new().build_hasher();
        h.write_u8(0x54);
        h.finish()
    };
    let mut bytes = [0u8; 16];
    bytes[..8].copy_from_slice(&hi.to_le_bytes());
    bytes[8..].copy_from_slice(&lo.to_le_bytes());
    // Format as RFC 4122 UUID v4 (random, no hardware identifiers)
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    format!(
        "{:02x}{:02x}{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}",
        bytes[0], bytes[1], bytes[2], bytes[3],
        bytes[4], bytes[5], bytes[6], bytes[7],
        bytes[8], bytes[9], bytes[10], bytes[11],
        bytes[12], bytes[13], bytes[14], bytes[15]
    )
}

/// Stored exclusively in data/stats.json
#[derive(Debug, Clone, Serialize, Deserialize)]
struct StatsData {
    #[serde(default = "default_version")]
    version: u32,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    device_id: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    device_name: String,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    input_devices: BTreeMap<String, InputDeviceRecord>,
    #[serde(default)]
    days: BTreeMap<String, DayBucket>,
}

impl Default for StatsData {
    fn default() -> Self {
        Self {
            version: 3,
            device_id: generate_device_id(),
            device_name: String::new(),
            input_devices: BTreeMap::new(),
            days: BTreeMap::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct Snapshot {
    pub today: String,
    pub device_id: String,
    pub device_name: String,
    pub input_devices: BTreeMap<String, InputDeviceRecord>,
    pub layout: String,
    pub mouse_layout: String,
    pub lang: String,
    pub font: String,
    pub theme: String,
    pub palette: String,
    pub custom_color: String,
    pub radius: String,
    pub sensitivity: String,
    pub key_style: String,
    pub show_counts: bool,
    pub track_mouse: bool,
    pub track_cursor_path: bool,
    pub auto_check_update: bool,
    pub data_path: String,
    pub style_path: String,
    pub osd: OsdConfig,
    pub days: BTreeMap<String, DayBucket>,
}

#[derive(Debug, Clone, Serialize)]
pub struct MergeStatsResult {
    pub added_days: usize,
    pub merged_days: usize,
    pub added_keys: u64,
    pub added_mouse: u64,
    pub merged_track_days: usize,
}

pub struct AddResult {
    pub day: String,
    pub hour: usize,
    pub hour_count: u64,
    pub total: u64,
    pub mouse_total: u64,
    pub key_count: u64,
    pub is_mouse: bool,
}

struct Inner {
    stats: StatsData,
    style: StyleConfig,
    stats_dirty: bool,
    device_shards: BTreeMap<String, MonthlyDeviceShard>,
    dirty_shards: HashSet<String>,
    track_files: BTreeMap<String, DailyTrackFile>,
    dirty_tracks: HashSet<String>,
}

pub struct Store {
    stats_path: PathBuf,
    style_path: PathBuf,
    inner: Mutex<Inner>,
    flush_scheduled: AtomicBool,
}

impl Store {
    pub fn open() -> Arc<Self> {
        let (stats_path, style_path) = resolve_paths();

        let raw_stats = fs::read_to_string(&stats_path).ok();
        let mut stats = raw_stats
            .as_deref()
            .and_then(|s| serde_json::from_str::<StatsData>(s).ok())
            .unwrap_or_default();
        let mut stats_dirty = false;
        if stats.device_id.trim().is_empty() {
            stats.device_id = generate_device_id();
            stats_dirty = stats_path.exists();
        }

        // Load style/config.json; if absent, migrate any legacy settings from old stats.json
        let mut style = fs::read_to_string(&style_path)
            .ok()
            .and_then(|s| serde_json::from_str::<StyleConfig>(&s).ok())
            .or_else(|| {
                raw_stats
                    .as_deref()
                    .and_then(|s| serde_json::from_str::<StyleConfig>(s).ok())
            })
            .unwrap_or_default();

        if style.layout.trim().is_empty() {
            style.layout = default_layout();
        }

        // Ensure style/config.json exists on disk so users can inspect/edit it
        if !style_path.exists() {
            let _ = write_json_atomic(&style_path, &style);
        }
        // Ensure style/mice/ exists with the default ergonomic mouse SVG template
        if let Some(style_dir) = style_path.parent() {
            let _ = ensure_default_mouse_template(&style_dir.join("mice"), false);
            let _ = fs::create_dir_all(style_dir.join("devices"));
        }

        let store = Arc::new(Self {
            stats_path,
            style_path,
            inner: Mutex::new(Inner {
                stats,
                style,
                stats_dirty,
                device_shards: BTreeMap::new(),
                dirty_shards: HashSet::new(),
                track_files: BTreeMap::new(),
                dirty_tracks: HashSet::new(),
            }),
            flush_scheduled: AtomicBool::new(false),
        });
        if stats_dirty {
            store.flush_now();
        }
        store.migrate_legacy_daily_tracks();
        store
    }

    fn migrate_legacy_daily_tracks(&self) {
        let dir = self.tracks_dir();
        let Ok(entries) = fs::read_dir(&dir) else { return; };
        let mut legacy_paths: Vec<(String, PathBuf)> = Vec::new();
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|s| s.to_str()) != Some("json") {
                continue;
            }
            let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else { continue; };
            if stem.len() == 10 && stem.as_bytes()[4] == b'-' && stem.as_bytes()[7] == b'-' {
                legacy_paths.push((stem.to_string(), path));
            }
        }
        if legacy_paths.is_empty() {
            return;
        }
        legacy_paths.sort_by(|a, b| a.0.cmp(&b.0));
        let mut by_month: BTreeMap<String, Vec<(String, PathBuf, DailyTrackFile)>> = BTreeMap::new();
        for (day, path) in legacy_paths {
            if let Some(tf) = fs::read_to_string(&path)
                .ok()
                .and_then(|s| serde_json::from_str::<DailyTrackFile>(&s).ok())
            {
                let month = day[..7].to_string();
                by_month.entry(month).or_default().push((day, path, tf));
            }
        }
        for (month, items) in by_month {
            let mpath = dir.join(format!("{month}.json"));
            let mut shard = fs::read_to_string(&mpath)
                .ok()
                .and_then(|s| serde_json::from_str::<MonthlyTrackShard>(&s).ok())
                .unwrap_or_else(|| MonthlyTrackShard {
                    month: month.clone(),
                    days: BTreeMap::new(),
                });
            let mut changed = false;
            for (day, _path, tf) in &items {
                if !shard.days.contains_key(day) {
                    shard.days.insert(day.clone(), tf.clone());
                    changed = true;
                }
            }
            let ok = if changed {
                write_json_atomic(&mpath, &shard).is_ok()
            } else {
                mpath.exists()
            };
            if ok {
                for (_day, path, _tf) in items {
                    let _ = fs::remove_file(path);
                }
            }
        }
    }

    pub fn data_dir(&self) -> PathBuf {
        self.stats_path.parent().map(|p| p.to_path_buf()).unwrap_or_else(|| PathBuf::from("."))
    }

    pub fn devices_dir(&self) -> PathBuf {
        self.data_dir().join("devices")
    }

    pub fn tracks_dir(&self) -> PathBuf {
        self.data_dir().join("tracks")
    }

    pub fn style_dir(&self) -> PathBuf {
        self.style_path.parent().map(|p| p.to_path_buf()).unwrap_or_else(|| PathBuf::from("."))
    }

    pub fn fonts_dir(&self) -> PathBuf {
        self.style_dir().join("fonts")
    }

    pub fn layouts_dir(&self) -> PathBuf {
        self.style_dir().join("layouts")
    }

    /// Reserved directory for custom SVG mouse layouts (`style/mice/`).
    pub fn mice_dir(&self) -> PathBuf {
        self.style_dir().join("mice")
    }

    pub fn devices_style_dir(&self) -> PathBuf {
        self.style_dir().join("devices")
    }

    pub fn export_default_mouse(&self) -> Result<String, String> {
        ensure_default_mouse_template(&self.mice_dir(), true)
    }

    fn touch_input_device(inner: &mut Inner, dev: &InputDeviceMeta, day: &str) {
        if dev.id.trim().is_empty() {
            return;
        }
        let rec = inner
            .stats
            .input_devices
            .entry(dev.id.clone())
            .or_insert_with(|| InputDeviceRecord {
                kind: dev.kind.clone(),
                name: dev.name.clone(),
                vid_pid: dev.vid_pid.clone(),
                alias: String::new(),
                layout: String::new(),
                dpi: 0,
                first_seen: day.to_string(),
                last_seen: day.to_string(),
            });
        if rec.first_seen.is_empty() {
            rec.first_seen = day.to_string();
        }
        rec.last_seen = day.to_string();
        if rec.name.is_empty() && !dev.name.is_empty() {
            rec.name = dev.name.clone();
        }
        if rec.vid_pid.is_empty() && !dev.vid_pid.is_empty() {
            rec.vid_pid = dev.vid_pid.clone();
        }
    }

    fn load_or_init_shard<'a>(
        devices_dir: &Path,
        shards: &'a mut BTreeMap<String, MonthlyDeviceShard>,
        month: &str,
    ) -> &'a mut MonthlyDeviceShard {
        if !shards.contains_key(month) {
            let path = devices_dir.join(format!("{month}.json"));
            let loaded = fs::read_to_string(&path)
                .ok()
                .and_then(|s| serde_json::from_str::<MonthlyDeviceShard>(&s).ok())
                .unwrap_or_else(|| MonthlyDeviceShard {
                    month: month.to_string(),
                    days: BTreeMap::new(),
                });
            shards.insert(month.to_string(), loaded);
        }
        shards.get_mut(month).unwrap()
    }

    #[allow(dead_code)]
    pub fn add(self: &Arc<Self>, vk: u16) -> AddResult {
        self.add_with_device(vk, None)
    }

    pub fn add_with_device(self: &Arc<Self>, vk: u16, device: Option<&InputDeviceMeta>) -> AddResult {
        let now = Local::now();
        let day = now.format("%Y-%m-%d").to_string();
        let month = day[..7].to_string();
        let hour = (now.hour() as usize).min(23);
        let is_mouse = is_mouse_vk(vk);
        let devices_dir = self.devices_dir();

        let res = {
            let mut guard = self.inner.lock().unwrap();
            let bucket = guard.stats.days.entry(day.clone()).or_default();
            bucket.hours[hour] += 1;
            let vk_str = vk.to_string();
            let key_count = if is_mouse {
                bucket.mouse_total += 1;
                let e = bucket.mouse.entry(vk_str.clone()).or_insert(0);
                *e += 1;
                *e
            } else {
                bucket.total += 1;
                let e = bucket.keys.entry(vk_str.clone()).or_insert(0);
                *e += 1;
                *e
            };
            let out = AddResult {
                day: day.clone(),
                hour,
                hour_count: bucket.hours[hour],
                total: bucket.total,
                mouse_total: bucket.mouse_total,
                key_count,
                is_mouse,
            };
            if let Some(dev) = device {
                if !dev.id.is_empty() {
                    Self::touch_input_device(&mut guard, dev, &day);
                    let shard = Self::load_or_init_shard(&devices_dir, &mut guard.device_shards, &month);
                    let dev_day = shard
                        .days
                        .entry(day)
                        .or_default()
                        .entry(dev.id.clone())
                        .or_default();
                    dev_day.total += 1;
                    *dev_day.keys.entry(vk_str).or_insert(0) += 1;
                    guard.dirty_shards.insert(month);
                }
            }
            guard.stats_dirty = true;
            out
        };
        self.schedule_flush();
        res
    }

    pub fn add_mouse_distance(
        self: &Arc<Self>,
        dist_dp: u64,
        raw_dist: u64,
        device: Option<&InputDeviceMeta>,
    ) {
        if dist_dp == 0 && raw_dist == 0 {
            return;
        }
        let day = Local::now().format("%Y-%m-%d").to_string();
        let month = day[..7].to_string();
        let devices_dir = self.devices_dir();

        {
            let mut guard = self.inner.lock().unwrap();
            let bucket = guard.stats.days.entry(day.clone()).or_default();
            bucket.mouse_dist_dp = bucket.mouse_dist_dp.saturating_add(dist_dp);
            bucket.mouse_raw_dist = bucket.mouse_raw_dist.saturating_add(raw_dist);
            if let Some(dev) = device {
                if !dev.id.is_empty() {
                    Self::touch_input_device(&mut guard, dev, &day);
                    let shard = Self::load_or_init_shard(&devices_dir, &mut guard.device_shards, &month);
                    let dev_day = shard
                        .days
                        .entry(day)
                        .or_default()
                        .entry(dev.id.clone())
                        .or_default();
                    dev_day.dist_dp = dev_day.dist_dp.saturating_add(dist_dp);
                    dev_day.raw_dist = dev_day.raw_dist.saturating_add(raw_dist);
                    guard.dirty_shards.insert(month);
                }
            }
            guard.stats_dirty = true;
        }
        self.schedule_flush();
    }

    fn load_daily_track_from_disk(tracks_dir: &Path, day: &str) -> Option<DailyTrackFile> {
        if day.len() >= 7 {
            let month = &day[..7];
            let mpath = tracks_dir.join(format!("{month}.json"));
            if let Some(shard) = fs::read_to_string(&mpath)
                .ok()
                .and_then(|s| serde_json::from_str::<MonthlyTrackShard>(&s).ok())
            {
                if let Some(tf) = shard.days.get(day) {
                    return Some(tf.clone());
                }
            }
        }
        let legacy_path = tracks_dir.join(format!("{day}.json"));
        fs::read_to_string(&legacy_path)
            .ok()
            .and_then(|s| serde_json::from_str::<DailyTrackFile>(&s).ok())
    }

    pub fn append_track_samples(self: &Arc<Self>, samples: &[TrackSample]) {
        if samples.is_empty() {
            return;
        }
        let day = Local::now().format("%Y-%m-%d").to_string();
        let tracks_dir = self.tracks_dir();
        {
            let mut guard = self.inner.lock().unwrap();
            if !guard.track_files.contains_key(&day) {
                let loaded = Self::load_daily_track_from_disk(&tracks_dir, &day).unwrap_or_else(|| DailyTrackFile {
                    date: day.clone(),
                    monitors: Vec::new(),
                    points: Vec::new(),
                });
                guard.track_files.insert(day.clone(), loaded);
            }
            let tf = guard.track_files.get_mut(&day).unwrap();
            if tf.points.len() >= MAX_DAILY_TRACK_POINTS {
                return;
            }
            for s in samples {
                if tf.points.len() >= MAX_DAILY_TRACK_POINTS {
                    break;
                }
                let mon_idx = match tf.monitors.iter().position(|m| m.id == s.monitor_id) {
                    Some(i) => i,
                    None => {
                        tf.monitors.push(TrackMonitor {
                            id: s.monitor_id.clone(),
                            name: s.monitor_name.clone(),
                            width: s.width,
                            height: s.height,
                        });
                        tf.monitors.len() - 1
                    }
                };
                tf.points.push([mon_idx as u16, s.u.min(1000), s.v.min(1000), s.dt_ms]);
            }
            guard.dirty_tracks.insert(day);
        }
        self.schedule_flush();
    }

    pub fn get_daily_tracks(&self, day: &str) -> DailyTrackFile {
        let clean = day.trim();
        let valid = clean.len() == 10 && clean.as_bytes()[4] == b'-' && clean.as_bytes()[7] == b'-';
        let target_day = if valid {
            clean.to_string()
        } else {
            Local::now().format("%Y-%m-%d").to_string()
        };
        let guard = self.inner.lock().unwrap();
        if let Some(tf) = guard.track_files.get(&target_day) {
            return tf.clone();
        }
        drop(guard);
        Self::load_daily_track_from_disk(&self.tracks_dir(), &target_day).unwrap_or_else(|| DailyTrackFile {
            date: target_day,
            monitors: Vec::new(),
            points: Vec::new(),
        })
    }

    pub fn clear_daily_tracks(&self, day: &str) {
        let clean = day.trim();
        let target_day = if clean.len() == 10 && clean.as_bytes()[4] == b'-' && clean.as_bytes()[7] == b'-' {
            clean.to_string()
        } else {
            Local::now().format("%Y-%m-%d").to_string()
        };
        {
            let mut guard = self.inner.lock().unwrap();
            guard.track_files.remove(&target_day);
            guard.dirty_tracks.remove(&target_day);
        }
        let tracks_dir = self.tracks_dir();
        let _ = fs::remove_file(tracks_dir.join(format!("{target_day}.json")));
        if target_day.len() >= 7 {
            let month = &target_day[..7];
            let mpath = tracks_dir.join(format!("{month}.json"));
            if let Some(mut shard) = fs::read_to_string(&mpath)
                .ok()
                .and_then(|s| serde_json::from_str::<MonthlyTrackShard>(&s).ok())
            {
                if shard.days.remove(&target_day).is_some() {
                    if shard.days.is_empty() {
                        let _ = fs::remove_file(&mpath);
                    } else {
                        let _ = write_json_atomic(&mpath, &shard);
                    }
                }
            }
        }
    }

    pub fn get_device_month_stats(&self, month: &str) -> MonthlyDeviceShard {
        let clean = month.trim();
        let target = if clean.len() == 7 && clean.as_bytes()[4] == b'-' {
            clean.to_string()
        } else {
            Local::now().format("%Y-%m").to_string()
        };
        let guard = self.inner.lock().unwrap();
        if let Some(sh) = guard.device_shards.get(&target) {
            return sh.clone();
        }
        drop(guard);
        let path = self.devices_dir().join(format!("{target}.json"));
        fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str::<MonthlyDeviceShard>(&s).ok())
            .unwrap_or_else(|| MonthlyDeviceShard {
                month: target,
                days: BTreeMap::new(),
            })
    }

    pub fn update_input_device(&self, id: &str, alias: &str, dpi: u64) -> bool {
        let updated = {
            let mut guard = self.inner.lock().unwrap();
            if let Some(rec) = guard.stats.input_devices.get_mut(id) {
                rec.alias = alias.trim().chars().take(40).collect();
                rec.dpi = dpi.clamp(0, 30000);
                guard.stats_dirty = true;
                true
            } else {
                false
            }
        };
        if updated {
            self.flush_now();
        }
        updated
    }

    pub fn track_cursor_path(&self) -> bool {
        self.inner.lock().unwrap().style.track_cursor_path
    }

    pub fn set_track_cursor_path(&self, enabled: bool) -> bool {
        let cfg = {
            let mut guard = self.inner.lock().unwrap();
            guard.style.track_cursor_path = enabled;
            guard.style.clone()
        };
        let _ = write_json_atomic(&self.style_path, &cfg);
        enabled
    }

    pub fn set_mouse_layout(&self, layout: &str) -> bool {
        let ok = !layout.is_empty()
            && layout.len() <= 48
            && layout
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
        if !ok {
            return false;
        }
        let cfg = {
            let mut guard = self.inner.lock().unwrap();
            guard.style.mouse_layout = layout.to_string();
            guard.style.clone()
        };
        let _ = write_json_atomic(&self.style_path, &cfg);
        true
    }

    pub fn set_layout(&self, layout: &str) -> bool {
        let ok = !layout.is_empty()
            && layout.len() <= 48
            && layout
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
        if !ok {
            return false;
        }
        let cfg = {
            let mut guard = self.inner.lock().unwrap();
            guard.style.layout = layout.to_string();
            guard.style.clone()
        };
        let _ = write_json_atomic(&self.style_path, &cfg);
        true
    }

    #[allow(clippy::too_many_arguments)]
    pub fn set_preferences(
        &self,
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
    ) {
        let cfg = {
            let mut guard = self.inner.lock().unwrap();
            if let Some(l) = lang {
                if matches!(
                    l.as_str(),
                    "auto" | "zh-CN" | "zh-TW" | "en" | "ja" | "ko" | "de" | "fr" | "es"
                ) {
                    guard.style.lang = l;
                }
            }
            if let Some(f) = font {
                if matches!(f.as_str(), "misans" | "serif" | "system")
                    || (f.starts_with("custom:") && !f.contains("..") && !f.contains('/') && !f.contains('\\'))
                {
                    guard.style.font = f;
                }
            }
            if let Some(t) = theme {
                if matches!(t.as_str(), "auto" | "light" | "dark") {
                    guard.style.theme = t;
                }
            }
            if let Some(p) = palette {
                if matches!(p.as_str(), "lime" | "terracotta" | "forest" | "slate" | "mono" | "custom") {
                    guard.style.palette = p;
                }
            }
            if let Some(cc) = custom_color {
                if cc.starts_with('#') && cc.len() == 7 {
                    guard.style.custom_color = cc;
                }
            }
            if let Some(r) = radius {
                if matches!(r.as_str(), "sharp" | "normal" | "soft") {
                    guard.style.radius = r;
                }
            }
            if let Some(s) = sensitivity {
                if matches!(s.as_str(), "low" | "normal" | "high") {
                    guard.style.sensitivity = s;
                }
            }
            if let Some(k) = key_style {
                if matches!(k.as_str(), "auto" | "win" | "mac-sym" | "mac-text") {
                    guard.style.key_style = k;
                }
            }
            if let Some(sc) = show_counts {
                guard.style.show_counts = sc;
            }
            if let Some(tm) = track_mouse {
                guard.style.track_mouse = tm;
            }
            if let Some(acu) = auto_check_update {
                guard.style.auto_check_update = acu;
            }
            guard.style.clone()
        };
        let _ = write_json_atomic(&self.style_path, &cfg);
    }

    pub fn track_mouse(&self) -> bool {
        self.inner.lock().unwrap().style.track_mouse
    }

    pub fn set_osd(&self, next: OsdConfig) -> OsdConfig {
        let (osd, cfg) = {
            let mut guard = self.inner.lock().unwrap();
            let mut c = guard.style.osd.clone();
            if matches!(next.mode.as_str(), "shortcuts" | "all") {
                c.mode = next.mode;
            }
            c.show_mouse = next.show_mouse;
            if matches!(
                next.position.as_str(),
                "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"
            ) {
                c.position = next.position;
            }
            let mon = next.monitor.trim();
            if mon == "cursor"
                || mon == "primary"
                || mon.parse::<usize>().is_ok()
                || (mon.starts_with("hw:") && mon.len() > 3 && mon.len() <= 256)
            {
                c.monitor = mon.to_string();
            }
            if matches!(next.style.as_str(), "dark" | "light" | "contrast") {
                c.style = next.style;
            }
            if matches!(next.size.as_str(), "sm" | "md" | "lg") {
                c.size = next.size;
            }
            c.duration_ms = next.duration_ms.clamp(600, 4000);
            c.max_lines = next.max_lines.clamp(1, 6);
            c.opacity = next.opacity.clamp(40, 100);
            c.edge_offset = next.edge_offset.clamp(8, 160);
            c.show_tap_mod = next.show_tap_mod;
            c.merge_repeat = next.merge_repeat;
            c.hide_in_password = next.hide_in_password;
            c.always_on_fullscreen = next.always_on_fullscreen;
            let sc = next.toggle_shortcut.trim();
            if sc.is_empty() {
                c.toggle_shortcut.clear();
            } else if let Some(norm) = crate::keys::normalize_shortcut_str(sc) {
                c.toggle_shortcut = norm;
            }
            guard.style.osd = c.clone();
            (c, guard.style.clone())
        };
        let _ = write_json_atomic(&self.style_path, &cfg);
        osd
    }

    pub fn osd_config(&self) -> OsdConfig {
        self.inner.lock().unwrap().style.osd.clone()
    }

    pub fn accent_rgb(&self) -> (u8, u8, u8) {
        let guard = self.inner.lock().unwrap();
        match guard.style.palette.as_str() {
            "terracotta" => (200, 90, 50),
            "forest" => (46, 125, 91),
            "slate" => (59, 102, 156),
            "mono" => (63, 63, 70),
            "custom" => parse_hex_rgb(&guard.style.custom_color).unwrap_or((128, 204, 40)),
            _ => (128, 204, 40),
        }
    }

    pub fn snapshot(&self) -> Snapshot {
        let guard = self.inner.lock().unwrap();
        Snapshot {
            today: Local::now().format("%Y-%m-%d").to_string(),
            device_id: guard.stats.device_id.clone(),
            device_name: guard.stats.device_name.clone(),
            input_devices: guard.stats.input_devices.clone(),
            layout: guard.style.layout.clone(),
            mouse_layout: guard.style.mouse_layout.clone(),
            lang: guard.style.lang.clone(),
            font: guard.style.font.clone(),
            theme: guard.style.theme.clone(),
            palette: guard.style.palette.clone(),
            custom_color: guard.style.custom_color.clone(),
            radius: guard.style.radius.clone(),
            sensitivity: guard.style.sensitivity.clone(),
            key_style: guard.style.key_style.clone(),
            show_counts: guard.style.show_counts,
            track_mouse: guard.style.track_mouse,
            track_cursor_path: guard.style.track_cursor_path,
            auto_check_update: guard.style.auto_check_update,
            data_path: self.stats_path.to_string_lossy().to_string(),
            style_path: self.style_path.to_string_lossy().to_string(),
            osd: guard.style.osd.clone(),
            days: guard.stats.days.clone(),
        }
    }

    fn schedule_flush(self: &Arc<Self>) {
        if self
            .flush_scheduled
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_ok()
        {
            let store = Arc::clone(self);
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(FLUSH_DELAY_SECS));
                store.flush_scheduled.store(false, Ordering::SeqCst);
                store.flush_now();
            });
        }
    }

    pub fn merge_stats_json(&self, raw: &str) -> Result<MergeStatsResult, String> {
        let incoming: StatsData =
            serde_json::from_str(raw).map_err(|e| format!("JSON 格式无效: {e}"))?;
        if incoming.days.is_empty() {
            return Err("文件中未找到有效的统计数据（days 为空）".into());
        }

        let mut added_days = 0usize;
        let mut merged_days = 0usize;
        let mut added_keys = 0u64;
        let mut added_mouse = 0u64;

        {
            let mut guard = self.inner.lock().unwrap();
            for (day, in_bucket) in incoming.days {
                let bytes = day.as_bytes();
                if bytes.len() != 10 || bytes[4] != b'-' || bytes[7] != b'-' {
                    continue;
                }
                added_keys = added_keys.saturating_add(in_bucket.total);
                added_mouse = added_mouse.saturating_add(in_bucket.mouse_total);
                if let Some(existing) = guard.stats.days.get_mut(&day) {
                    existing.total = existing.total.saturating_add(in_bucket.total);
                    existing.mouse_total = existing.mouse_total.saturating_add(in_bucket.mouse_total);
                    existing.mouse_dist_dp = existing.mouse_dist_dp.saturating_add(in_bucket.mouse_dist_dp);
                    existing.mouse_raw_dist = existing.mouse_raw_dist.saturating_add(in_bucket.mouse_raw_dist);
                    for (dst, src) in existing.hours.iter_mut().zip(in_bucket.hours.iter()) {
                        *dst = dst.saturating_add(*src);
                    }
                    for (k, v) in in_bucket.keys {
                        let e = existing.keys.entry(k).or_insert(0);
                        *e = e.saturating_add(v);
                    }
                    for (m, v) in in_bucket.mouse {
                        let e = existing.mouse.entry(m).or_insert(0);
                        *e = e.saturating_add(v);
                    }
                    merged_days += 1;
                } else {
                    guard.stats.days.insert(day, in_bucket);
                    added_days += 1;
                }
            }
            for (dev_id, rec) in incoming.input_devices {
                guard.stats.input_devices.entry(dev_id).or_insert(rec);
            }
            if added_days == 0 && merged_days == 0 {
                return Err("文件中未找到合法日期格式的统计记录".into());
            }
            guard.stats_dirty = true;
        }

        self.flush_now();

        Ok(MergeStatsResult {
            added_days,
            merged_days,
            added_keys,
            added_mouse,
            merged_track_days: 0,
        })
    }

    fn merge_daily_track_file(&self, incoming: DailyTrackFile) -> bool {
        if incoming.date.len() != 10 || incoming.points.is_empty() {
            return false;
        }
        let day = incoming.date.clone();
        let tracks_dir = self.tracks_dir();
        let mut guard = self.inner.lock().unwrap();
        if !guard.track_files.contains_key(&day) {
            let loaded = Self::load_daily_track_from_disk(&tracks_dir, &day).unwrap_or_else(|| DailyTrackFile {
                date: day.clone(),
                monitors: Vec::new(),
                points: Vec::new(),
            });
            guard.track_files.insert(day.clone(), loaded);
        }
        let tf = guard.track_files.get_mut(&day).unwrap();
        if tf.points.len() >= MAX_DAILY_TRACK_POINTS {
            return false;
        }
        let mut mon_remap: Vec<u16> = Vec::with_capacity(incoming.monitors.len());
        for m in &incoming.monitors {
            let idx = match tf.monitors.iter().position(|ex| ex.id == m.id) {
                Some(i) => i,
                None => {
                    tf.monitors.push(m.clone());
                    tf.monitors.len() - 1
                }
            };
            mon_remap.push(idx as u16);
        }
        let before = tf.points.len();
        for pt in incoming.points {
            if tf.points.len() >= MAX_DAILY_TRACK_POINTS {
                break;
            }
            let mapped_mon = mon_remap.get(pt[0] as usize).copied().unwrap_or(0);
            tf.points.push([mapped_mon, pt[1].min(1000), pt[2].min(1000), pt[3]]);
        }
        if tf.points.len() > before {
            guard.dirty_tracks.insert(day);
            true
        } else {
            false
        }
    }

    pub fn merge_track_json_str(&self, raw: &str) -> usize {
        if let Ok(shard) = serde_json::from_str::<MonthlyTrackShard>(raw) {
            let mut count = 0;
            for (_day, tf) in shard.days {
                if self.merge_daily_track_file(tf) {
                    count += 1;
                }
            }
            return count;
        }
        if let Ok(tf) = serde_json::from_str::<DailyTrackFile>(raw) {
            if self.merge_daily_track_file(tf) {
                return 1;
            }
        }
        0
    }

    pub fn merge_track_files(&self, track_jsons: &[String]) -> usize {
        let mut count = 0;
        for raw in track_jsons {
            count += self.merge_track_json_str(raw);
        }
        if count > 0 {
            self.flush_now();
        }
        count
    }

    pub fn export_backup_zip(&self) -> Result<Vec<u8>, String> {
        self.flush_now();
        let mut buf = Cursor::new(Vec::new());
        {
            let mut zw = ZipWriter::new(&mut buf);
            let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

            let stats_json = {
                let guard = self.inner.lock().unwrap();
                let mut st = guard.stats.clone();
                st.version = 3;
                serde_json::to_string_pretty(&st).map_err(|e| e.to_string())?
            };
            zw.start_file("stats.json", opts).map_err(|e| e.to_string())?;
            zw.write_all(stats_json.as_bytes()).map_err(|e| e.to_string())?;

            let mut add_dir_jsons = |dir: PathBuf, prefix: &str| -> Result<(), String> {
                if let Ok(entries) = fs::read_dir(&dir) {
                    let mut paths: Vec<PathBuf> = entries
                        .flatten()
                        .map(|e| e.path())
                        .filter(|p| p.extension().and_then(|s| s.to_str()) == Some("json"))
                        .collect();
                    paths.sort();
                    for p in paths {
                        if let (Some(name), Ok(data)) = (p.file_name().and_then(|s| s.to_str()), fs::read(&p)) {
                            zw.start_file(format!("{prefix}/{name}"), opts).map_err(|e| e.to_string())?;
                            zw.write_all(&data).map_err(|e| e.to_string())?;
                        }
                    }
                }
                Ok(())
            };
            add_dir_jsons(self.tracks_dir(), "tracks")?;
            add_dir_jsons(self.devices_dir(), "devices")?;

            zw.finish().map_err(|e| e.to_string())?;
        }
        Ok(buf.into_inner())
    }

    pub fn merge_backup_zip(&self, bytes: &[u8]) -> Result<MergeStatsResult, String> {
        let mut archive = ZipArchive::new(Cursor::new(bytes))
            .map_err(|_| "无效的 .zip 备份文件".to_string())?;
        let mut stats_raw: Option<String> = None;
        let mut track_raws: Vec<String> = Vec::new();
        for i in 0..archive.len() {
            let mut file = archive.by_index(i).map_err(|e| e.to_string())?;
            if file.is_dir() {
                continue;
            }
            let name = file.name().replace('\\', "/");
            if name == "stats.json" || name.ends_with("/stats.json") {
                let mut s = String::new();
                if file.read_to_string(&mut s).is_ok() {
                    stats_raw = Some(s);
                }
            } else if name.contains("tracks/") && name.ends_with(".json") {
                let mut s = String::new();
                if file.read_to_string(&mut s).is_ok() {
                    track_raws.push(s);
                }
            }
        }
        let mut res = match stats_raw {
            Some(raw) => match self.merge_stats_json(&raw) {
                Ok(r) => r,
                Err(_) if !track_raws.is_empty() => MergeStatsResult {
                    added_days: 0,
                    merged_days: 0,
                    added_keys: 0,
                    added_mouse: 0,
                    merged_track_days: 0,
                },
                Err(e) => return Err(e),
            },
            None => MergeStatsResult {
                added_days: 0,
                merged_days: 0,
                added_keys: 0,
                added_mouse: 0,
                merged_track_days: 0,
            },
        };
        let track_days = self.merge_track_files(&track_raws);
        res.merged_track_days = track_days;
        if res.added_days == 0 && res.merged_days == 0 && res.merged_track_days == 0 {
            return Err("压缩包中未找到可合并的统计或轨迹数据".into());
        }
        Ok(res)
    }

    pub fn flush_now(&self) {
        let (stats_opt, shards_to_write, tracks_to_write) = {
            let mut guard = self.inner.lock().unwrap();
            let stats_opt = if guard.stats_dirty {
                guard.stats_dirty = false;
                guard.stats.version = 3;
                Some(guard.stats.clone())
            } else {
                None
            };
            let mut shards = Vec::new();
            if !guard.dirty_shards.is_empty() {
                let months: Vec<String> = guard.dirty_shards.drain().collect();
                for m in months {
                    if let Some(sh) = guard.device_shards.get(&m) {
                        shards.push((m, sh.clone()));
                    }
                }
            }
            let mut tracks = Vec::new();
            if !guard.dirty_tracks.is_empty() {
                let days: Vec<String> = guard.dirty_tracks.drain().collect();
                for d in days {
                    if let Some(tf) = guard.track_files.get(&d) {
                        tracks.push((d, tf.clone()));
                    }
                }
            }
            (stats_opt, shards, tracks)
        };
        if let Some(stats) = stats_opt {
            if write_json_atomic(&self.stats_path, &stats).is_err() {
                self.inner.lock().unwrap().stats_dirty = true;
            }
        }
        if !shards_to_write.is_empty() {
            let dir = self.devices_dir();
            for (month, shard) in shards_to_write {
                let path = dir.join(format!("{month}.json"));
                if write_json_atomic(&path, &shard).is_err() {
                    self.inner.lock().unwrap().dirty_shards.insert(month);
                }
            }
        }
        if !tracks_to_write.is_empty() {
            let dir = self.tracks_dir();
            let mut by_month: BTreeMap<String, Vec<(String, DailyTrackFile)>> = BTreeMap::new();
            for (day, tf) in tracks_to_write {
                let month = if day.len() >= 7 { day[..7].to_string() } else { day.clone() };
                by_month.entry(month).or_default().push((day, tf));
            }
            for (month, items) in by_month {
                let path = dir.join(format!("{month}.json"));
                let mut shard = fs::read_to_string(&path)
                    .ok()
                    .and_then(|s| serde_json::from_str::<MonthlyTrackShard>(&s).ok())
                    .unwrap_or_else(|| MonthlyTrackShard {
                        month: month.clone(),
                        days: BTreeMap::new(),
                    });
                for (day, tf) in &items {
                    shard.days.insert(day.clone(), tf.clone());
                }
                if write_json_atomic(&path, &shard).is_err() {
                    let mut guard = self.inner.lock().unwrap();
                    for (day, _) in items {
                        guard.dirty_tracks.insert(day);
                    }
                } else {
                    for (day, _) in items {
                        let _ = fs::remove_file(dir.join(format!("{day}.json")));
                    }
                }
            }
        }
    }
}

fn write_json_atomic<T: Serialize>(path: &Path, value: &T) -> std::io::Result<()> {
    let payload = serde_json::to_string_pretty(value)
        .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, payload)?;
    if fs::rename(&tmp, path).is_err() {
        fs::copy(&tmp, path)?;
        let _ = fs::remove_file(&tmp);
    }
    Ok(())
}

fn resolve_paths() -> (PathBuf, PathBuf) {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let portable_data = dir.join("data");
            let portable_style = dir.join("style");
            if portable_data.is_dir() || portable_style.is_dir() {
                return (
                    portable_data.join("stats.json"),
                    portable_style.join("config.json"),
                );
            }
        }
    }
    let base = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from(".")).join("Keytrace");
    (
        base.join("data").join("stats.json"),
        base.join("style").join("config.json"),
    )
}

const DEFAULT_MOUSE_TEMPLATE_JSON: &str = r##"{
  "id": "ergo-default",
  "name": "5键人体工学鼠",
  "viewBox": "0 0 112 168",
  "svg": "<path class=\"mshell\" d=\"M 58,10 C 38,10 22,20 22,48 l -0.697266,22.308594 c 2.084317,0.502 3.589691,2.399447 3.517578,4.634765 l -0.4375,13.542969 c -0.06521,2.021336 -0.20616,6.721191 -0.271484,8.746094 l -0.4375,13.542968 c -0.06989,2.16658 -1.599121,3.93756 -3.617187,4.40039 C 21.150274,144.92795 37.708185,158 58,158 79,158 96,144 96,112 L 94,48 C 94,20 78,10 58,10 Z\"/><path class=\"mpart\" data-mvk=\"1001\" d=\"M24,48 C24,23 38,13 56,12 L56,22.25 A8,8 0 0,0 50,30 L50,54 A8,8 0 0,0 56,61.75 L56,66 L23,66 Z\"/><path class=\"mpart\" data-mvk=\"1002\" d=\"M60,12 C78,13 92,23 92,48 L93,66 L60,66 L60,61.75 A8,8 0 0,0 66,54 L66,30 A8,8 0 0,0 60,22.25 Z\"/><path class=\"mwheel-ind\" data-mvk=\"1006\" d=\"M52,32 L52,29 A6,6 0 0,1 64,29 L64,32 Z\"/><rect class=\"mwheel-ind\" data-mvk=\"1003\" x=\"52\" y=\"34\" width=\"12\" height=\"16\"/><path class=\"mwheel-ind\" data-mvk=\"1007\" d=\"M52,52 L64,52 L64,55 A6,6 0 0,1 52,55 Z\"/><rect class=\"mpart\" data-mvk=\"1005\" x=\"-24.905704\" y=\"-90.571732\" width=\"7\" height=\"19\" rx=\"3.5\" transform=\"rotate(-178.32612)\"/><rect class=\"mpart\" data-mvk=\"1004\" x=\"-24.905704\" y=\"-112.57173\" width=\"7\" height=\"19\" rx=\"3.5\" transform=\"rotate(-178.32612)\"/><text class=\"mlbl\" data-mlbl=\"1001\" x=\"39\" y=\"40\">L</text><text class=\"mval\" data-mval=\"1001\" x=\"39\" y=\"53\"></text><text class=\"mlbl\" data-mlbl=\"1002\" x=\"77\" y=\"40\">R</text><text class=\"mval\" data-mval=\"1002\" x=\"77\" y=\"53\"></text><text class=\"mlbl\" id=\"mousePalmPct\" x=\"58\" y=\"122\" style=\"font-size:8.5px;opacity:.72\"></text><rect id=\"mousePalmHit\" x=\"24\" y=\"72\" width=\"68\" height=\"78\" rx=\"28\" fill=\"transparent\" style=\"cursor:pointer\"><title>点击切换：总次数 / 百分比</title></rect><path d=\"M58,25 L55.5,29 L60.5,29 Z\" fill=\"var(--muted)\" style=\"pointer-events:none\"/><path d=\"M58,59 L55.5,55 L60.5,55 Z\" fill=\"var(--muted)\" style=\"pointer-events:none\"/>"
}
"##;

const BASIC_MOUSE_TEMPLATE_JSON: &str = r##"{
  "id": "basic-3",
  "name": "3键通用鼠",
  "viewBox": "0 0 112 168",
  "svg": "<path class=\"mshell\" d=\"M22,48 C22,20 38,10 58,10 C78,10 94,20 94,48 L96,112 C96,144 79,158 58,158 C37,158 20,144 20,112 Z\"/><path class=\"mpart\" data-mvk=\"1001\" d=\"M24,48 C24,23 38,13 56,12 L56,22.25 A8,8 0 0,0 50,30 L50,54 A8,8 0 0,0 56,61.75 L56,66 L23,66 Z\"/><path class=\"mpart\" data-mvk=\"1002\" d=\"M60,12 C78,13 92,23 92,48 L93,66 L60,66 L60,61.75 A8,8 0 0,0 66,54 L66,30 A8,8 0 0,0 60,22.25 Z\"/><path class=\"mwheel-ind\" data-mvk=\"1006\" d=\"M52,32 L52,29 A6,6 0 0,1 64,29 L64,32 Z\"/><rect class=\"mwheel-ind\" data-mvk=\"1003\" x=\"52\" y=\"34\" width=\"12\" height=\"16\" rx=\"4\"/><path class=\"mwheel-ind\" data-mvk=\"1007\" d=\"M52,52 L64,52 L64,55 A6,6 0 0,1 52,55 Z\"/><text class=\"mlbl\" data-mlbl=\"1001\" x=\"39\" y=\"40\">L</text><text class=\"mval\" data-mval=\"1001\" x=\"39\" y=\"53\"></text><text class=\"mlbl\" data-mlbl=\"1002\" x=\"77\" y=\"40\">R</text><text class=\"mval\" data-mval=\"1002\" x=\"77\" y=\"53\"></text><text class=\"mlbl\" id=\"mousePalmPct\" x=\"58\" y=\"122\" style=\"font-size:8.5px;opacity:.72\"></text><rect id=\"mousePalmHit\" x=\"24\" y=\"72\" width=\"68\" height=\"78\" rx=\"28\" fill=\"transparent\" style=\"cursor:pointer\"><title>点击切换：总次数 / 百分比</title></rect><path d=\"M58,25 L55.5,29 L60.5,29 Z\" fill=\"var(--muted)\" style=\"pointer-events:none\"/><path d=\"M58,59 L55.5,55 L60.5,55 Z\" fill=\"var(--muted)\" style=\"pointer-events:none\"/>"
}
"##;

pub fn ensure_default_mouse_template(mice_dir: &Path, overwrite: bool) -> Result<String, String> {
    fs::create_dir_all(mice_dir).map_err(|e| e.to_string())?;
    let target = mice_dir.join("ergo-default.json");
    if overwrite || !target.exists() {
        fs::write(&target, DEFAULT_MOUSE_TEMPLATE_JSON).map_err(|e| e.to_string())?;
    }
    let basic = mice_dir.join("basic-3.json");
    if overwrite || !basic.exists() {
        fs::write(&basic, BASIC_MOUSE_TEMPLATE_JSON).map_err(|e| e.to_string())?;
    }
    Ok(target.to_string_lossy().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_store(name: &str) -> Store {
        let dir = std::env::temp_dir().join(format!("keytrace_test_{}_{}", std::process::id(), name));
        let _ = fs::remove_dir_all(&dir);
        Store {
            stats_path: dir.join("data").join("stats.json"),
            style_path: dir.join("style").join("config.json"),
            inner: Mutex::new(Inner {
                stats: StatsData::default(),
                style: StyleConfig::default(),
                stats_dirty: false,
                device_shards: BTreeMap::new(),
                dirty_shards: HashSet::new(),
                track_files: BTreeMap::new(),
                dirty_tracks: HashSet::new(),
            }),
            flush_scheduled: AtomicBool::new(false),
        }
    }

    #[test]
    fn merge_adds_new_days_and_sums_overlapping_days() {
        let store = temp_store("merge_ok");
        let v1_json = r#"{
            "version": 1,
            "layout": "68",
            "days": {
                "2026-12-07": {
                    "total": 100,
                    "mouse_total": 20,
                    "hours": [0,0,0,0,0,0,0,0,0,10,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
                    "keys": { "65": 60, "66": 40 },
                    "mouse": { "1001": 20 }
                }
            }
        }"#;
        let r1 = store.merge_stats_json(v1_json).unwrap();
        assert_eq!(r1.added_days, 1);
        assert_eq!(r1.merged_days, 0);
        assert_eq!(r1.added_keys, 100);
        assert_eq!(r1.added_mouse, 20);

        let v2_json = r#"{
            "version": 2,
            "days": {
                "2026-12-07": {
                    "total": 50,
                    "mouse_total": 5,
                    "hours": [0,0,0,0,0,0,0,0,0,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0],
                    "keys": { "65": 30, "67": 20 },
                    "mouse": { "1001": 5 }
                },
                "2026-12-08": {
                    "total": 12,
                    "mouse_total": 3,
                    "hours": [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
                    "keys": { "32": 12 },
                    "mouse": { "1002": 3 }
                }
            }
        }"#;
        let r2 = store.merge_stats_json(v2_json).unwrap();
        assert_eq!(r2.added_days, 1);
        assert_eq!(r2.merged_days, 1);
        assert_eq!(r2.added_keys, 62);
        assert_eq!(r2.added_mouse, 8);

        let snap = store.snapshot();
        let d7 = &snap.days["2026-12-07"];
        assert_eq!(d7.total, 150);
        assert_eq!(d7.mouse_total, 25);
        assert_eq!(d7.hours[9], 14);
        assert_eq!(d7.hours[10], 1);
        assert_eq!(d7.keys["65"], 90);
        assert_eq!(d7.keys["66"], 40);
        assert_eq!(d7.keys["67"], 20);
        assert_eq!(d7.mouse["1001"], 25);
        assert_eq!(snap.days["2026-12-08"].total, 12);

        let _ = fs::remove_dir_all(store.stats_path.parent().unwrap().parent().unwrap());
    }

    #[test]
    fn merge_rejects_empty_or_invalid_json() {
        let store = temp_store("merge_err");
        assert!(store.merge_stats_json("not json").is_err());
        assert!(store.merge_stats_json(r#"{"version":2,"days":{}}"#).is_err());
        let _ = fs::remove_dir_all(store.stats_path.parent().unwrap().parent().unwrap());
    }

    #[test]
    fn device_id_is_valid_uuid_v4_and_preserved_on_merge() {
        let store = temp_store("device_id");
        let original_id = store.snapshot().device_id;
        assert_eq!(original_id.len(), 36);
        assert_eq!(&original_id[14..15], "4");
        let variant = original_id.chars().nth(19).unwrap();
        assert!(matches!(variant, '8' | '9' | 'a' | 'b'));
        assert_ne!(original_id, generate_device_id());

        let incoming = r#"{
            "version": 2,
            "device_id": "11111111-1111-4111-8111-111111111111",
            "device_name": "Work PC",
            "days": {
                "2026-12-08": {
                    "total": 5,
                    "mouse_total": 0,
                    "hours": [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
                    "keys": { "65": 5 },
                    "mouse": {}
                }
            }
        }"#;
        store.merge_stats_json(incoming).unwrap();
        assert_eq!(store.snapshot().device_id, original_id);

        let _ = fs::remove_dir_all(store.stats_path.parent().unwrap().parent().unwrap());
    }

    #[test]
    fn per_device_monthly_shard_and_mouse_distance_persist() {
        let store = Arc::new(temp_store("device_shard"));
        let mx_master = InputDeviceMeta {
            id: "ms_1234abcd".into(),
            kind: "mouse".into(),
            name: "Logitech (046D:C548)".into(),
            vid_pid: "046D:C548".into(),
        };
        let sanwa = InputDeviceMeta {
            id: "kb_5678ef01".into(),
            kind: "keyboard".into(),
            name: "SANWA (04D9:1234)".into(),
            vid_pid: "04D9:1234".into(),
        };
        store.add_with_device(1001, Some(&mx_master));
        store.add_with_device(65, Some(&sanwa));
        store.add_mouse_distance(1250, 4800, Some(&mx_master));
        store.flush_now();

        let snap = store.snapshot();
        assert!(snap.input_devices.contains_key("ms_1234abcd"));
        assert!(snap.input_devices.contains_key("kb_5678ef01"));
        let today = snap.today.clone();
        let bucket = &snap.days[&today];
        assert_eq!(bucket.total, 1);
        assert_eq!(bucket.mouse_total, 1);
        assert_eq!(bucket.mouse_dist_dp, 1250);
        assert_eq!(bucket.mouse_raw_dist, 4800);

        let month = &today[..7];
        let shard_path = store.devices_dir().join(format!("{month}.json"));
        let raw = fs::read_to_string(&shard_path).expect("monthly device shard written");
        let shard: MonthlyDeviceShard = serde_json::from_str(&raw).unwrap();
        assert_eq!(shard.month, month);
        let ms_day = &shard.days[&today]["ms_1234abcd"];
        assert_eq!(ms_day.total, 1);
        assert_eq!(ms_day.keys["1001"], 1);
        assert_eq!(ms_day.dist_dp, 1250);
        assert_eq!(ms_day.raw_dist, 4800);
        assert_eq!(shard.days[&today]["kb_5678ef01"].keys["65"], 1);

        let _ = fs::remove_dir_all(store.stats_path.parent().unwrap().parent().unwrap());
    }

    #[test]
    fn monthly_track_shard_and_zip_roundtrip() {
        let s1 = Arc::new(temp_store("track_zip_src"));
        s1.append_track_samples(&[TrackSample {
            monitor_id: "m1".into(),
            monitor_name: "Primary".into(),
            width: 1920,
            height: 1080,
            u: 500,
            v: 500,
            dt_ms: 16,
        }]);
        s1.flush_now();
        let today = Local::now().format("%Y-%m-%d").to_string();
        let month = &today[..7];
        assert!(s1.tracks_dir().join(format!("{month}.json")).exists());
        assert_eq!(s1.get_daily_tracks(&today).points.len(), 1);

        let zip_bytes = s1.export_backup_zip().unwrap();
        let s2 = temp_store("track_zip_dst");
        let res = s2.merge_backup_zip(&zip_bytes).unwrap();
        assert_eq!(res.merged_track_days, 1);
        assert_eq!(s2.get_daily_tracks(&today).points.len(), 1);

        let _ = fs::remove_dir_all(s1.stats_path.parent().unwrap().parent().unwrap());
        let _ = fs::remove_dir_all(s2.stats_path.parent().unwrap().parent().unwrap());
    }

    #[test]
    fn legacy_daily_track_auto_migrates_and_cleans_up() {
        let store = temp_store("legacy_mig");
        let tracks_dir = store.tracks_dir();
        fs::create_dir_all(&tracks_dir).unwrap();
        let legacy_path = tracks_dir.join("2026-12-09.json");
        let legacy = DailyTrackFile {
            date: "2026-12-09".into(),
            monitors: vec![TrackMonitor {
                id: "m1".into(),
                name: "Primary".into(),
                width: 1920,
                height: 1080,
            }],
            points: vec![[0, 100, 200, 16]],
        };
        write_json_atomic(&legacy_path, &legacy).unwrap();
        assert!(legacy_path.exists());

        store.migrate_legacy_daily_tracks();
        assert!(!legacy_path.exists(), "legacy daily file should be removed");
        assert!(tracks_dir.join("2026-12.json").exists(), "monthly shard should be created");
        assert_eq!(store.get_daily_tracks("2026-12-09").points.len(), 1);

        let _ = fs::remove_dir_all(store.stats_path.parent().unwrap().parent().unwrap());
    }
}
