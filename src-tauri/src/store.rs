use crate::keys::is_mouse_vk;
use chrono::{Local, Timelike};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

const FLUSH_DELAY_SECS: u64 = 30;
const VALID_LAYOUTS: &[&str] = &[
    "61", "64", "68", "78-mac", "82", "84", "87", "98", "100", "104", "108",
];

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
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OsdConfig {
    #[serde(default = "default_osd_mode")]
    pub mode: String, // "shortcuts" | "all"
    #[serde(default = "default_true")]
    pub show_mouse: bool,
    #[serde(default = "default_osd_pos")]
    pub position: String, // "bottom-left" | "bottom-center" | "bottom-right"
    #[serde(default = "default_osd_style")]
    pub style: String, // "dark" | "light" | "contrast"
    #[serde(default = "default_osd_size")]
    pub size: String, // "sm" | "md" | "lg"
    #[serde(default = "default_osd_duration")]
    pub duration_ms: u64,
    #[serde(default = "default_osd_queue")]
    pub queue_mode: String, // "single" | "stack"
}

fn default_osd_mode() -> String {
    "shortcuts".into()
}
fn default_true() -> bool {
    true
}
fn default_osd_pos() -> String {
    "bottom-center".into()
}
fn default_osd_style() -> String {
    "dark".into()
}
fn default_osd_size() -> String {
    "md".into()
}
fn default_osd_duration() -> u64 {
    1500
}
fn default_osd_queue() -> String {
    "single".into()
}

impl Default for OsdConfig {
    fn default() -> Self {
        Self {
            mode: default_osd_mode(),
            show_mouse: true,
            position: default_osd_pos(),
            style: default_osd_style(),
            size: default_osd_size(),
            duration_ms: default_osd_duration(),
            queue_mode: default_osd_queue(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct PersistedData {
    #[serde(default = "default_version")]
    version: u32,
    #[serde(default = "default_layout")]
    layout: String,
    #[serde(default = "default_theme")]
    theme: String, // "auto" | "light" | "dark"
    #[serde(default = "default_palette")]
    palette: String, // "terracotta" | "forest" | "slate" | "mono"
    #[serde(default = "default_key_style")]
    key_style: String, // "auto" | "win" | "mac-sym" | "mac-text"
    #[serde(default)]
    show_counts: bool,
    #[serde(default = "default_true")]
    track_mouse: bool,
    #[serde(default)]
    osd: OsdConfig,
    #[serde(default)]
    days: BTreeMap<String, DayBucket>,
}

fn default_version() -> u32 {
    2
}
fn default_layout() -> String {
    if cfg!(target_os = "macos") {
        "78-mac".into()
    } else {
        "68".into()
    }
}
fn default_theme() -> String {
    "auto".into()
}
fn default_palette() -> String {
    "terracotta".into()
}
fn default_key_style() -> String {
    "auto".into()
}

impl Default for PersistedData {
    fn default() -> Self {
        Self {
            version: 2,
            layout: default_layout(),
            theme: default_theme(),
            palette: default_palette(),
            key_style: default_key_style(),
            show_counts: false,
            track_mouse: true,
            osd: OsdConfig::default(),
            days: BTreeMap::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct Snapshot {
    pub today: String,
    pub layout: String,
    pub theme: String,
    pub palette: String,
    pub key_style: String,
    pub show_counts: bool,
    pub track_mouse: bool,
    pub data_path: String,
    pub osd: OsdConfig,
    pub days: BTreeMap<String, DayBucket>,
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
    data: PersistedData,
    dirty: bool,
}

pub struct Store {
    path: PathBuf,
    inner: Mutex<Inner>,
    flush_scheduled: AtomicBool,
}

impl Store {
    pub fn open() -> Arc<Self> {
        let path = resolve_data_file();
        let data = fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str::<PersistedData>(&s).ok())
            .map(|mut d| {
                if !VALID_LAYOUTS.contains(&d.layout.as_str()) {
                    d.layout = default_layout();
                }
                d
            })
            .unwrap_or_default();

        Arc::new(Self {
            path,
            inner: Mutex::new(Inner { data, dirty: false }),
            flush_scheduled: AtomicBool::new(false),
        })
    }

    pub fn data_dir(&self) -> PathBuf {
        self.path
            .parent()
            .map(|p| p.to_path_buf())
            .unwrap_or_else(|| PathBuf::from("."))
    }

    pub fn add(self: &Arc<Self>, vk: u16) -> AddResult {
        let now = Local::now();
        let day = now.format("%Y-%m-%d").to_string();
        let hour = (now.hour() as usize).min(23);
        let is_mouse = is_mouse_vk(vk);

        let res = {
            let mut guard = self.inner.lock().unwrap();
            let bucket = guard.data.days.entry(day.clone()).or_default();
            bucket.hours[hour] += 1;
            let key_count = if is_mouse {
                bucket.mouse_total += 1;
                let e = bucket.mouse.entry(vk.to_string()).or_insert(0);
                *e += 1;
                *e
            } else {
                bucket.total += 1;
                let e = bucket.keys.entry(vk.to_string()).or_insert(0);
                *e += 1;
                *e
            };
            let out = AddResult {
                day,
                hour,
                hour_count: bucket.hours[hour],
                total: bucket.total,
                mouse_total: bucket.mouse_total,
                key_count,
                is_mouse,
            };
            guard.dirty = true;
            out
        };
        self.schedule_flush();
        res
    }

    pub fn set_layout(&self, layout: &str) -> bool {
        if !VALID_LAYOUTS.contains(&layout) {
            return false;
        }
        {
            let mut guard = self.inner.lock().unwrap();
            guard.data.layout = layout.to_string();
            guard.dirty = true;
        }
        self.flush_now();
        true
    }

    pub fn set_preferences(
        &self,
        theme: Option<String>,
        palette: Option<String>,
        key_style: Option<String>,
        show_counts: Option<bool>,
        track_mouse: Option<bool>,
    ) {
        {
            let mut guard = self.inner.lock().unwrap();
            if let Some(t) = theme {
                if matches!(t.as_str(), "auto" | "light" | "dark") {
                    guard.data.theme = t;
                    guard.dirty = true;
                }
            }
            if let Some(p) = palette {
                if matches!(p.as_str(), "terracotta" | "forest" | "slate" | "mono") {
                    guard.data.palette = p;
                    guard.dirty = true;
                }
            }
            if let Some(k) = key_style {
                if matches!(k.as_str(), "auto" | "win" | "mac-sym" | "mac-text") {
                    guard.data.key_style = k;
                    guard.dirty = true;
                }
            }
            if let Some(sc) = show_counts {
                guard.data.show_counts = sc;
                guard.dirty = true;
            }
            if let Some(tm) = track_mouse {
                guard.data.track_mouse = tm;
                guard.dirty = true;
            }
        }
        self.flush_now();
    }

    pub fn track_mouse(&self) -> bool {
        self.inner.lock().unwrap().data.track_mouse
    }

    pub fn set_osd(&self, next: OsdConfig) -> OsdConfig {
        let cfg = {
            let mut guard = self.inner.lock().unwrap();
            let mut c = guard.data.osd.clone();
            if matches!(next.mode.as_str(), "shortcuts" | "all") {
                c.mode = next.mode;
            }
            c.show_mouse = next.show_mouse;
            if matches!(
                next.position.as_str(),
                "bottom-left" | "bottom-center" | "bottom-right"
            ) {
                c.position = next.position;
            }
            if matches!(next.style.as_str(), "dark" | "light" | "contrast") {
                c.style = next.style;
            }
            if matches!(next.size.as_str(), "sm" | "md" | "lg") {
                c.size = next.size;
            }
            c.duration_ms = next.duration_ms.clamp(600, 4000);
            if matches!(next.queue_mode.as_str(), "single" | "stack") {
                c.queue_mode = next.queue_mode;
            }
            guard.data.osd = c.clone();
            guard.dirty = true;
            c
        };
        self.flush_now();
        cfg
    }

    pub fn osd_config(&self) -> OsdConfig {
        self.inner.lock().unwrap().data.osd.clone()
    }

    pub fn snapshot(&self) -> Snapshot {
        let guard = self.inner.lock().unwrap();
        Snapshot {
            today: Local::now().format("%Y-%m-%d").to_string(),
            layout: guard.data.layout.clone(),
            theme: guard.data.theme.clone(),
            palette: guard.data.palette.clone(),
            key_style: guard.data.key_style.clone(),
            show_counts: guard.data.show_counts,
            track_mouse: guard.data.track_mouse,
            data_path: self.path.to_string_lossy().to_string(),
            osd: guard.data.osd.clone(),
            days: guard.data.days.clone(),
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

    pub fn flush_now(&self) {
        let payload = {
            let mut guard = self.inner.lock().unwrap();
            if !guard.dirty {
                return;
            }
            match serde_json::to_string(&guard.data) {
                Ok(json) => {
                    guard.dirty = false;
                    json
                }
                Err(_) => return,
            }
        };

        if let Some(parent) = self.path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let tmp = self.path.with_extension("json.tmp");
        if fs::write(&tmp, payload).is_ok() {
            if fs::rename(&tmp, &self.path).is_err() {
                if fs::copy(&tmp, &self.path).is_ok() {
                    let _ = fs::remove_file(&tmp);
                } else {
                    self.inner.lock().unwrap().dirty = true;
                }
            }
        } else {
            self.inner.lock().unwrap().dirty = true;
        }
    }
}

fn resolve_data_file() -> PathBuf {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let portable = dir.join("data");
            if portable.is_dir() {
                return portable.join("stats.json");
            }
        }
    }
    let base = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    base.join("Keytrace").join("stats.json")
}
