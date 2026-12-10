//! Signed, channel-aware self-updates via tauri-plugin-updater.
//!
//! The frontend picks which GitHub release to target (stable or dev channel) and passes that
//! release's `latest.json` URL here. Every downloaded bundle is verified against the public key
//! in tauri.conf.json before it is installed, so a bad URL can't install an unsigned binary.

use serde::Serialize;
use std::sync::Mutex;
use tauri::{ipc::Channel, AppHandle, State, Url};
use tauri_plugin_updater::{Update, UpdaterExt};

/// Only release manifests from this repository are accepted.
const ALLOWED_ENDPOINT_PREFIX: &str =
    "https://github.com/Spoekle/SSRM-automation/releases/download/";

/// The update found by the last `check_update`, waiting for `install_update`.
#[derive(Default)]
pub struct PendingUpdate(Mutex<Option<Update>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    version: String,
    current_version: String,
    notes: Option<String>,
    date: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(tag = "event", content = "data", rename_all_fields = "camelCase")]
pub enum DownloadEvent {
    Started { content_length: Option<u64> },
    Progress { chunk_length: usize },
    Finished,
}

fn validate_endpoint(endpoint: &str) -> Result<Url, String> {
    if !endpoint.starts_with(ALLOWED_ENDPOINT_PREFIX) || !endpoint.ends_with("/latest.json") {
        return Err(format!(
            "Refusing update manifest from unexpected URL: {}",
            endpoint
        ));
    }
    endpoint
        .parse::<Url>()
        .map_err(|e| format!("Invalid update URL: {}", e))
}

/// Check one release's manifest. `allow_downgrade` lets a beta build move back to stable
/// (by default the updater only accepts strictly newer versions).
#[tauri::command]
pub async fn check_update(
    app: AppHandle,
    pending: State<'_, PendingUpdate>,
    endpoint: String,
    allow_downgrade: bool,
) -> Result<Option<UpdateInfo>, String> {
    let url = validate_endpoint(&endpoint)?;

    let mut builder = app
        .updater_builder()
        .endpoints(vec![url])
        .map_err(|e| format!("Failed to configure updater: {}", e))?;
    if allow_downgrade {
        builder = builder.version_comparator(|current, remote| remote.version != current);
    }

    let update = builder
        .build()
        .map_err(|e| format!("Failed to build updater: {}", e))?
        .check()
        .await
        .map_err(|e| format!("Update check failed: {}", e))?;

    let info = update.as_ref().map(|u| UpdateInfo {
        version: u.version.clone(),
        current_version: u.current_version.clone(),
        notes: u.body.clone(),
        date: u.date.map(|d| d.to_string()),
    });

    *pending.0.lock().map_err(|_| "Updater state is poisoned")? = update;
    Ok(info)
}

/// Download, verify and install the pending update, streaming progress, then restart.
/// On Windows the NSIS installer takes over and the app exits on its own.
#[tauri::command]
pub async fn install_update(
    app: AppHandle,
    pending: State<'_, PendingUpdate>,
    on_event: Channel<DownloadEvent>,
) -> Result<(), String> {
    let update = pending
        .0
        .lock()
        .map_err(|_| "Updater state is poisoned")?
        .take()
        .ok_or("No update pending; check for updates first")?;

    let mut started = false;
    update
        .download_and_install(
            |chunk_length, content_length| {
                if !started {
                    let _ = on_event.send(DownloadEvent::Started { content_length });
                    started = true;
                }
                let _ = on_event.send(DownloadEvent::Progress { chunk_length });
            },
            || {
                let _ = on_event.send(DownloadEvent::Finished);
            },
        )
        .await
        .map_err(|e| format!("Update install failed: {}", e))?;

    app.restart();
}
