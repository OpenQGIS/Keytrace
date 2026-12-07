use chrono::Local;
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
    pub total: u64,
    pub keys: BTreeMap<String, u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OsdConfig {
    #[serde(default = "default_osd_mode")]
    pub mode: String, // "shortcuts" | "all"
    #[serde(default = "default_osd_pos")]
    pub position: String, // "bottom-left" | "bottom-center" | "bottom-right"
}

fn default_osd_mode() -> String {
    "shortcuts".into()
}
fn default_osd_pos() -> String {
    "bottom-center".into()
}

impl Default for OsdConfig {
    fn default() -> Self {
        Self {
            mode: default_osd_mode(),
            position: default_osd_pos(),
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
    #[serde(default)]
    osd: OsdConfig,
    #[serde(default)]
    days: BTreeMap<String, DayBucket>,
}

fn default_version() -> u32 {
    1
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

impl Default for PersistedData {
    fn default() -> Self {
        Self {
            version: 1,
            layout: default_layout(),
            theme: default_theme(),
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
    pub osd: OsdConfig,
    pub days: BTreeMap<String, DayBucket>,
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

    pub fn add(self: &Arc<Self>, vk: u16) -> (String, u64, u64) {
        let day = today_iso();
        let (day_total, key_count) = {
            let mut guard = self.inner.lock().unwrap();
            let bucket = guard.data.days.entry(day.clone()).or_default();
            bucket.total += 1;
            let entry = bucket.keys.entry(vk.to_string()).or_insert(0);
            *entry += 1;
            let res = (bucket.total, *entry);
            guard.dirty = true;
            res
        };
        self.schedule_flush();
        (day, day_total, key_count)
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

    pub fn set_theme(&self, theme: &str) -> bool {
        if !matches!(theme, "auto" | "light" | "dark") {
            return false;
        }
        {
            let mut guard = self.inner.lock().unwrap();
            guard.data.theme = theme.to_string();
            guard.dirty = true;
        }
        self.flush_now();
        true
    }

    pub fn set_osd(&self, mode: Option<String>, position: Option<String>) -> OsdConfig {
        let cfg = {
            let mut guard = self.inner.lock().unwrap();
            if let Some(m) = mode {
                if matches!(m.as_str(), "shortcuts" | "all") {
                    guard.data.osd.mode = m;
                    guard.dirty = true;
                }
            }
            if let Some(p) = position {
                if matches!(p.as_str(), "bottom-left" | "bottom-center" | "bottom-right") {
                    guard.data.osd.position = p;
                    guard.dirty = true;
                }
            }
            guard.data.osd.clone()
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
            today: today_iso(),
            layout: guard.data.layout.clone(),
            theme: guard.data.theme.clone(),
            osd: guard.data.osd.clone(),
            days: guard.data.days.clone(),
        }
    }

    /// Event-driven one-shot delayed flush: zero background wakeups when idle.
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
                // On Windows, rename over existing can occasionally fail if briefly locked; retry once via copy+remove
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

pub fn today_iso() -> String {
    Local::now().format("%Y-%m-%d").to_string()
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
