use crate::AppState;
use serde::{Deserialize, Serialize};
use std::process::Command;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::UpdaterExt;

pub const RELEASES_LATEST_URL: &str = "https://github.com/OpenQGIS/Keytrace/releases/latest";
const RELEASES_LATEST_API: &str = "https://api.github.com/repos/OpenQGIS/Keytrace/releases/latest";
const RELEASES_LIST_API: &str = "https://api.github.com/repos/OpenQGIS/Keytrace/releases?per_page=10";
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
    pub download_url: Option<String>,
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

#[derive(Debug, Deserialize)]
struct GhReleaseAsset {
    name: String,
    browser_download_url: String,
}

#[derive(Debug, Deserialize)]
struct GhLatestRelease {
    tag_name: String,
    html_url: Option<String>,
    published_at: Option<String>,
    body: Option<String>,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    prerelease: bool,
    #[serde(default)]
    assets: Vec<GhReleaseAsset>,
}

#[cfg(windows)]
fn is_portable_install() -> bool {
    std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(|dir| dir.join("data").is_dir() || dir.join("style").is_dir()))
        .unwrap_or(false)
}

fn find_asset_by_ext(assets: &[GhReleaseAsset], ext: &str) -> Option<String> {
    assets
        .iter()
        .find(|a| {
            a.name.to_ascii_lowercase().ends_with(ext)
                && ALLOWED_URL_PREFIXES
                    .iter()
                    .any(|p| a.browser_download_url.starts_with(p))
        })
        .map(|a| a.browser_download_url.clone())
}

fn pick_platform_asset_url(assets: &[GhReleaseAsset]) -> Option<String> {
    #[cfg(target_os = "macos")]
    {
        return find_asset_by_ext(assets, ".dmg");
    }
    #[cfg(windows)]
    {
        if is_portable_install() {
            return find_asset_by_ext(assets, ".zip").or_else(|| find_asset_by_ext(assets, ".exe"));
        } else {
            return find_asset_by_ext(assets, ".exe").or_else(|| find_asset_by_ext(assets, ".zip"));
        }
    }
    #[cfg(not(any(target_os = "macos", windows)))]
    {
        let _ = assets;
        None
    }
}

fn parse_semver_parts(v: &str) -> ((u64, u64, u64), Option<Vec<(bool, u64, String)>>) {
    let trimmed = v.trim().trim_start_matches('v');
    let (core, pre) = match trimmed.split_once('-') {
        Some((c, p)) => (c, Some(p)),
        None => (trimmed, None),
    };
    let mut parts = core.split('.').map(|s| s.parse::<u64>().unwrap_or(0));
    let tuple = (
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
    );
    let pre_parts = pre.map(|p| {
        p.split('.')
            .map(|seg| match seg.parse::<u64>() {
                Ok(n) => (true, n, String::new()),
                Err(_) => (false, 0, seg.to_ascii_lowercase()),
            })
            .collect()
    });
    (tuple, pre_parts)
}

pub(crate) fn is_newer_version(candidate: &str, current: &str) -> bool {
    let (c_core, c_pre) = parse_semver_parts(candidate);
    let (cur_core, cur_pre) = parse_semver_parts(current);
    if c_core != cur_core {
        return c_core > cur_core;
    }
    match (c_pre, cur_pre) {
        (None, Some(_)) => true,  // stable 0.3.0 > 0.3.0-beta.1
        (Some(_), None) => false, // 0.3.0-beta.1 < stable 0.3.0
        (None, None) => false,
        (Some(a), Some(b)) => {
            for i in 0..a.len().max(b.len()) {
                match (a.get(i), b.get(i)) {
                    (Some((true, na, _)), Some((true, nb, _))) if na != nb => return na > nb,
                    (Some((false, _, sa)), Some((false, _, sb))) if sa != sb => return sa > sb,
                    (Some((true, _, _)), Some((false, _, _))) => return false,
                    (Some((false, _, _)), Some((true, _, _))) => return true,
                    (Some(_), None) => return true,
                    (None, Some(_)) => return false,
                    _ => {}
                }
            }
            false
        }
    }
}

#[tauri::command]
pub async fn check_update(include_beta: Option<bool>, app: AppHandle) -> Result<UpdateCheckResult, String> {
    let current_version = app.package_info().version.to_string();
    let allow_beta = include_beta.unwrap_or(false);

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    let api_url = if allow_beta { RELEASES_LIST_API } else { RELEASES_LATEST_API };
    let resp = client
        .get(api_url)
        .header("User-Agent", format!("Keytrace/{current_version}"))
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !resp.status().is_success() {
        return Err(format!("GitHub API HTTP {}", resp.status()));
    }

    let latest: GhLatestRelease = if allow_beta {
        let list: Vec<GhLatestRelease> = resp.json().await.map_err(|e| e.to_string())?;
        list.into_iter()
            .find(|r| !r.draft && (allow_beta || !r.prerelease))
            .ok_or_else(|| "未找到可用发行版".to_string())?
    } else {
        resp.json().await.map_err(|e| e.to_string())?
    };
    let latest_clean = latest.tag_name.trim().trim_start_matches('v').to_string();
    let available = is_newer_version(&latest_clean, &current_version);

    if available {
        let release_url = latest
            .html_url
            .filter(|u| ALLOWED_URL_PREFIXES.iter().any(|p| u.starts_with(p)))
            .unwrap_or_else(|| tag_release_url(&latest_clean));
        let download_url = pick_platform_asset_url(&latest.assets);
        Ok(UpdateCheckResult {
            available: true,
            current_version,
            version: Some(latest_clean),
            date: latest.published_at,
            body: latest.body,
            release_url,
            download_url,
        })
    } else {
        Ok(UpdateCheckResult {
            available: false,
            current_version,
            version: None,
            date: None,
            body: None,
            release_url: RELEASES_LATEST_URL.to_string(),
            download_url: None,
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
