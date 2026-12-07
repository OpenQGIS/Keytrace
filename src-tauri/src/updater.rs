use crate::AppState;
use serde::Serialize;
use std::process::Command;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::UpdaterExt;

pub const RELEASES_LATEST_URL: &str = "https://github.com/OpenQGIS/Keytrace/releases/latest";
const ALLOWED_URL_PREFIXES: &[&str] = &[
    "https://github.com/OpenQGIS/Keytrace/",
    "https://openqgis.github.io/Keytrace/",
];

#[derive(Debug, Clone, Serialize)]
pub struct UpdateCheckResult {
    pub available: bool,
    pub current_version: String,
    pub version: Option<String>,
    pub date: Option<String>,
    pub body: Option<String>,
    pub release_url: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct UpdateProgress {
    pub stage: String, // "downloading" | "installing" | "restarting"
    pub downloaded: u64,
    pub total: Option<u64>,
    pub percent: Option<u8>,
}

fn tag_release_url(version: &str) -> String {
    let clean = version.trim_start_matches('v');
    format!("https://github.com/OpenQGIS/Keytrace/releases/tag/v{clean}")
}

#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<UpdateCheckResult, String> {
    let current_version = app.package_info().version.to_string();
    let updater = app.updater().map_err(|e| e.to_string())?;
    let update = updater.check().await.map_err(|e| e.to_string())?;

    if let Some(u) = update {
        let release_url = tag_release_url(&u.version);
        Ok(UpdateCheckResult {
            available: true,
            current_version,
            version: Some(u.version),
            date: u.date.map(|d| d.to_string()),
            body: u.body,
            release_url,
        })
    } else {
        Ok(UpdateCheckResult {
            available: false,
            current_version,
            version: None,
            date: None,
            body: None,
            release_url: RELEASES_LATEST_URL.to_string(),
        })
    }
}

#[tauri::command]
pub async fn download_and_install_update(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    let Some(update) = updater.check().await.map_err(|e| e.to_string())? else {
        return Err("当前已是最新版本".into());
    };

    let _ = app.emit_to(
        "main",
        "keytrace://update-progress",
        UpdateProgress {
            stage: "downloading".into(),
            downloaded: 0,
            total: None,
            percent: Some(0),
        },
    );

    let app_for_chunk = app.clone();
    let app_for_finish = app.clone();
    let state_for_finish = Arc::clone(&state);

    let mut downloaded: u64 = 0;
    let mut last_pct: Option<u8> = Some(0);
    let mut last_bytes: u64 = 0;

    let res = update
        .download_and_install(
            move |chunk_length, content_length| {
                downloaded += chunk_length as u64;
                let pct = content_length
                    .filter(|&t| t > 0)
                    .map(|t| ((downloaded.saturating_mul(100)) / t).min(100) as u8);

                let should_emit = match (pct, last_pct) {
                    (Some(p), Some(lp)) => p != lp,
                    (Some(_), None) => true,
                    (None, _) => downloaded.saturating_sub(last_bytes) >= 128 * 1024,
                };

                if should_emit {
                    last_pct = pct;
                    last_bytes = downloaded;
                    let _ = app_for_chunk.emit_to(
                        "main",
                        "keytrace://update-progress",
                        UpdateProgress {
                            stage: "downloading".into(),
                            downloaded,
                            total: content_length,
                            percent: pct,
                        },
                    );
                }
            },
            move || {
                state_for_finish.quitting.store(true, Ordering::SeqCst);
                state_for_finish.store.flush_now();
                let _ = app_for_finish.emit_to(
                    "main",
                    "keytrace://update-progress",
                    UpdateProgress {
                        stage: "installing".into(),
                        downloaded,
                        total: Some(downloaded),
                        percent: Some(100),
                    },
                );
            },
        )
        .await;

    if let Err(e) = res {
        state.quitting.store(false, Ordering::SeqCst);
        return Err(e.to_string());
    }

    let _ = app.emit_to(
        "main",
        "keytrace://update-progress",
        UpdateProgress {
            stage: "restarting".into(),
            downloaded: 0,
            total: None,
            percent: Some(100),
        },
    );
    app.restart();
}

#[tauri::command]
pub fn open_release_page(url: Option<String>) -> Result<(), String> {
    let target = match url {
        Some(u) if ALLOWED_URL_PREFIXES.iter().any(|p| u.starts_with(p)) => u,
        _ => RELEASES_LATEST_URL.to_string(),
    };

    #[cfg(windows)]
    Command::new("explorer")
        .arg(&target)
        .spawn()
        .map_err(|e| e.to_string())?;

    #[cfg(target_os = "macos")]
    Command::new("open")
        .arg(&target)
        .spawn()
        .map_err(|e| e.to_string())?;

    #[cfg(all(unix, not(target_os = "macos")))]
    Command::new("xdg-open")
        .arg(&target)
        .spawn()
        .map_err(|e| e.to_string())?;

    Ok(())
}
