// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::process::Command;
use tauri::{Emitter, Manager};

mod batch;
mod image_gen;
mod updater;

use image_gen::utils::{http_client, run_blocking};

/// Blocking process builder that never flashes a console window on Windows
fn no_window_cmd(program: &str) -> Command {
    #[allow(unused_mut)]
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    cmd
}

/// Async process builder (doesn't tie up runtime threads), no console window on Windows
fn no_window_cmd_async(program: &str) -> tokio::process::Command {
    let mut cmd = tokio::process::Command::new(program);
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(0x08000000);
    }
    cmd.kill_on_drop(true);
    cmd
}

/// Unique temp file path, so concurrent jobs never overwrite each other's files
fn unique_temp_path(prefix: &str, ext: &str) -> PathBuf {
    use std::sync::atomic::{AtomicU64, Ordering};
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let n = COUNTER.fetch_add(1, Ordering::Relaxed);
    std::env::temp_dir().join(format!("{}_{}_{}.{}", prefix, std::process::id(), n, ext))
}

#[derive(Serialize, Deserialize)]
pub struct ApiCheckResult {
    available: bool,
    message: String,
}

#[derive(Deserialize)]
struct ScoreSaberChecks {
    database: String,
    redis: String,
}

#[derive(Deserialize)]
struct ScoreSaberHealthResponse {
    status: String,
    checks: ScoreSaberChecks,
}

/// GET a JSON endpoint through the shared client (pooled connections + timeouts)
async fn get_json(
    url: &str,
    not_found: Option<&str>,
    label: &str,
) -> Result<serde_json::Value, String> {
    let response = http_client()
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Request failed: {}", e))?;
    if response.status().is_success() {
        response
            .json::<serde_json::Value>()
            .await
            .map_err(|e| format!("Failed to parse response: {}", e))
    } else if let (404, Some(msg)) = (response.status().as_u16(), not_found) {
        Err(msg.to_string())
    } else {
        Err(format!("{}API error: {}", label, response.status()))
    }
}

// Check if ScoreSaber API is available
#[tauri::command]
async fn check_scoresaber() -> Result<bool, String> {
    let Ok(response) = http_client()
        .get("https://scoresaber.com/api/v2/health")
        .send()
        .await
    else {
        return Ok(false);
    };
    if !response.status().is_success() {
        return Ok(false);
    }
    Ok(match response.json::<ScoreSaberHealthResponse>().await {
        Ok(health) => {
            health.status == "ok" && health.checks.database == "ok" && health.checks.redis == "ok"
        }
        Err(_) => false,
    })
}

// Fetch ScoreSaber leaderboard data by hash and difficulty
#[tauri::command]
async fn fetch_scoresaber(hash: String, difficulty: String) -> Result<serde_json::Value, String> {
    let url = format!(
        "https://scoresaber.com/api/leaderboard/by-hash/{}/info?difficulty={}",
        hash, difficulty
    );
    get_json(
        &url,
        Some("ScoreSaber data not found, difficulty may not exist"),
        "",
    )
    .await
}

// Fetch ScoreSaber qualified leaderboards by page
#[tauri::command]
async fn fetch_scoresaber_qualified_leaderboards(page: u32) -> Result<serde_json::Value, String> {
    let url = format!(
        "https://scoresaber.com/api/leaderboards?qualified=true&page={}",
        page
    );
    get_json(&url, None, "").await
}

// Check if BeatSaver API is available
#[tauri::command]
async fn check_beatsaver() -> Result<bool, String> {
    match http_client()
        .get("https://api.beatsaver.com/maps/id/3d56e")
        .send()
        .await
    {
        Ok(response) => Ok(response.status().is_success()),
        Err(_) => Ok(false),
    }
}

// Fetch BeatSaver map data by hash
#[tauri::command]
async fn fetch_beatsaver(hash: String) -> Result<serde_json::Value, String> {
    let url = format!("https://api.beatsaver.com/maps/hash/{}", hash);
    get_json(&url, None, "BeatSaver ").await
}

/// Write the embedded fonts to the app data folder (only files that are missing).
/// The fonts are compiled into the binary, so they no longer ship a second time
/// as bundled resources.
async fn materialize_fonts(app_handle: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?
        .join("fonts");
    tokio::fs::create_dir_all(&dir)
        .await
        .map_err(|e| format!("Failed to create fonts folder: {}", e))?;
    for (name, bytes) in image_gen::utils::installable_fonts() {
        let path = dir.join(name);
        if tokio::fs::metadata(&path).await.is_err() {
            tokio::fs::write(&path, bytes)
                .await
                .map_err(|e| format!("Failed to write {}: {}", name, e))?;
        }
    }
    Ok(dir)
}

// Open the fonts folder in the file explorer
#[tauri::command]
async fn open_fonts_folder(app_handle: tauri::AppHandle) -> Result<bool, String> {
    let fonts_path = materialize_fonts(&app_handle).await?;

    #[cfg(target_os = "windows")]
    let opener = "explorer";
    #[cfg(target_os = "macos")]
    let opener = "open";
    #[cfg(target_os = "linux")]
    let opener = "xdg-open";

    no_window_cmd(opener)
        .arg(fonts_path)
        .spawn()
        .map_err(|e| format!("Failed to open folder: {}", e))?;

    Ok(true)
}

// Install fonts to the user's font folder
#[tauri::command]
async fn install_fonts(app_handle: tauri::AppHandle) -> Result<bool, String> {
    let fonts = image_gen::utils::installable_fonts();
    let total_fonts = fonts.len();

    #[cfg(target_os = "windows")]
    let fonts_dir = {
        let local_app_data =
            std::env::var("LOCALAPPDATA").map_err(|_| "Failed to get LOCALAPPDATA")?;
        PathBuf::from(local_app_data)
            .join("Microsoft")
            .join("Windows")
            .join("Fonts")
    };

    #[cfg(target_os = "macos")]
    let fonts_dir = {
        let home = std::env::var("HOME").map_err(|_| "Failed to get HOME")?;
        PathBuf::from(home).join("Library").join("Fonts")
    };

    #[cfg(target_os = "linux")]
    let fonts_dir = {
        let home = std::env::var("HOME").map_err(|_| "Failed to get HOME")?;
        PathBuf::from(home)
            .join(".local")
            .join("share")
            .join("fonts")
    };

    tokio::fs::create_dir_all(&fonts_dir)
        .await
        .map_err(|e| format!("Failed to create fonts directory: {}", e))?;

    let mut installed = 0;
    let mut errors: Vec<String> = Vec::new();

    for (font_name, bytes) in fonts {
        let progress = ((installed as f32 / total_fonts as f32) * 100.0) as u32;
        let _ = app_handle.emit(
            "font-install-progress",
            serde_json::json!({
                "current": installed + 1,
                "total": total_fonts,
                "progress": progress,
                "fontName": font_name,
            }),
        );

        match tokio::fs::write(fonts_dir.join(font_name), bytes).await {
            Ok(_) => installed += 1,
            Err(e) => errors.push(format!("{}: {}", font_name, e)),
        }
    }

    let _ = app_handle.emit(
        "font-install-progress",
        serde_json::json!({
            "current": total_fonts,
            "total": total_fonts,
            "progress": 100,
            "fontName": "Complete",
            "done": true,
            "installed": installed,
            "errors": errors.len(),
        }),
    );

    if installed == 0 {
        return Err(format!(
            "Failed to install any fonts. Errors: {}",
            errors.join(", ")
        ));
    }

    Ok(true)
}

// Check if FFmpeg is installed
#[tauri::command]
async fn check_ffmpeg() -> Result<bool, String> {
    // Spawning a process blocks; keep it off the async runtime threads
    run_blocking(|| Ok(ffmpeg_available())).await
}

/// GUI apps don't inherit the user's shell PATH (on macOS a Finder launch only gets
/// /usr/bin:/bin:/usr/sbin:/sbin), so package-manager installs of ffmpeg/brew are
/// invisible. Append the usual install locations that exist and aren't already on PATH.
fn extend_path() {
    use std::path::PathBuf;

    let mut candidates: Vec<PathBuf> = Vec::new();

    #[cfg(target_os = "macos")]
    {
        candidates.extend(
            [
                "/opt/homebrew/bin",
                "/opt/homebrew/sbin",
                "/usr/local/bin",
                "/opt/local/bin",
            ]
            .iter()
            .map(PathBuf::from),
        );
    }

    #[cfg(target_os = "linux")]
    {
        candidates.extend(["/usr/local/bin", "/snap/bin"].iter().map(PathBuf::from));
        if let Ok(home) = std::env::var("HOME") {
            candidates.push(PathBuf::from(home).join(".local").join("bin"));
        }
    }

    #[cfg(target_os = "windows")]
    {
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            candidates.push(
                PathBuf::from(local)
                    .join("Microsoft")
                    .join("WinGet")
                    .join("Links"),
            );
        }
        if let Ok(program_data) = std::env::var("ProgramData") {
            candidates.push(PathBuf::from(program_data).join("chocolatey").join("bin"));
        }
    }

    let current = std::env::var_os("PATH").unwrap_or_default();
    let mut paths: Vec<PathBuf> = std::env::split_paths(&current).collect();
    let mut changed = false;
    for dir in candidates {
        if dir.is_dir() && !paths.contains(&dir) {
            paths.push(dir);
            changed = true;
        }
    }
    if changed {
        if let Ok(joined) = std::env::join_paths(paths) {
            std::env::set_var("PATH", joined);
        }
    }
}

fn command_exists(program: &str, version_arg: &str) -> bool {
    no_window_cmd(program)
        .arg(version_arg)
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

fn ffmpeg_available() -> bool {
    command_exists("ffmpeg", "-version")
}

/// Last few lines of a failed command's output, for error messages.
fn output_tail(output: &std::process::Output) -> String {
    let stderr = String::from_utf8_lossy(&output.stderr);
    let stdout = String::from_utf8_lossy(&output.stdout);
    let text = if stderr.trim().is_empty() {
        stdout
    } else {
        stderr
    };
    let lines: Vec<&str> = text.lines().filter(|l| !l.trim().is_empty()).collect();
    lines[lines.len().saturating_sub(5)..].join("\n")
}

fn run_install(mut cmd: Command, what: &str) -> Result<(), String> {
    let output = cmd
        .output()
        .map_err(|e| format!("Failed to start {}: {}", what, e))?;
    if output.status.success() {
        Ok(())
    } else {
        Err(format!("{} failed: {}", what, output_tail(&output)))
    }
}

/// Blocking: runs the platform package manager. `force` reinstalls when already present.
fn install_ffmpeg_blocking(app_handle: &tauri::AppHandle, force: bool) -> Result<(), String> {
    let progress = |msg: &str| {
        let _ = app_handle.emit("ffmpeg-install-progress", msg.to_string());
    };

    progress("Beginning FFmpeg installation...");

    #[cfg(target_os = "windows")]
    {
        if command_exists("winget", "--version") {
            progress("Installing FFmpeg via winget...");
            let mut cmd = no_window_cmd("winget");
            cmd.args([
                "install",
                "--id",
                "Gyan.FFmpeg",
                "-e",
                "--silent",
                "--accept-source-agreements",
                "--accept-package-agreements",
            ]);
            if force {
                cmd.arg("--force");
            }
            // winget returns non-zero for "already installed"; success is judged by ffmpeg running below.
            if let Err(e) = run_install(cmd, "winget") {
                println!("[FFmpeg] {}", e);
            }
        } else if command_exists("choco", "--version") {
            progress("winget not found. Installing FFmpeg via Chocolatey (admin prompt)...");
            let action = if force { "upgrade" } else { "install" };
            let script = format!(
                "Start-Process choco -Verb runAs -Wait -ArgumentList '{} ffmpeg -y'",
                action
            );
            let mut cmd = no_window_cmd("powershell");
            cmd.args(["-NoProfile", "-Command", script.as_str()]);
            run_install(cmd, "Chocolatey")?;
        } else {
            return Err(
                "Neither winget nor Chocolatey was found. Install FFmpeg manually from https://ffmpeg.org/download.html and add it to PATH.".to_string(),
            );
        }
    }

    #[cfg(target_os = "macos")]
    {
        if !command_exists("brew", "--version") {
            return Err(
                "Homebrew was not found. Install it from https://brew.sh, then try again (or install FFmpeg manually).".to_string(),
            );
        }
        progress("Installing FFmpeg via Homebrew (this can take a few minutes)...");
        let mut cmd = no_window_cmd("brew");
        cmd.args([if force { "reinstall" } else { "install" }, "ffmpeg"]);
        run_install(cmd, "brew")?;
    }

    #[cfg(target_os = "linux")]
    {
        let force_flag = if force { " --reinstall" } else { "" };
        let managers: [(&str, String); 4] = [
            (
                "apt-get",
                format!("apt-get update && apt-get install -y{} ffmpeg", force_flag),
            ),
            (
                "dnf",
                format!(
                    "dnf {} -y ffmpeg",
                    if force { "reinstall" } else { "install" }
                ),
            ),
            ("pacman", "pacman -S --noconfirm ffmpeg".to_string()),
            (
                "zypper",
                format!(
                    "zypper --non-interactive install{} ffmpeg",
                    if force { " -f" } else { "" }
                ),
            ),
        ];
        let (manager, script) = managers
            .iter()
            .find(|(bin, _)| command_exists(bin, "--version"))
            .ok_or_else(|| {
                "No supported package manager found (apt, dnf, pacman, zypper). Install FFmpeg with your distribution's package manager.".to_string()
            })?;

        if !command_exists("pkexec", "--version") {
            return Err(format!(
                "pkexec is not available to ask for admin rights. Run this in a terminal instead: sudo sh -c \"{}\"",
                script
            ));
        }

        progress(&format!(
            "Installing FFmpeg via {} (you'll be asked for your password)...",
            manager
        ));
        let mut cmd = no_window_cmd("pkexec");
        cmd.args(["sh", "-c", script.as_str()]);
        run_install(cmd, manager)?;
    }

    // Package managers may have created new PATH entries (e.g. winget Links) during install.
    extend_path();

    if ffmpeg_available() {
        progress("FFmpeg installation completed successfully.");
        Ok(())
    } else {
        Err("Installation finished but ffmpeg still can't be found. Restart the app, or check that ffmpeg is on your PATH.".to_string())
    }
}

async fn run_ffmpeg_install(app_handle: tauri::AppHandle, force: bool) -> Result<bool, String> {
    let handle = app_handle.clone();
    let result =
        tauri::async_runtime::spawn_blocking(move || install_ffmpeg_blocking(&handle, force))
            .await
            .map_err(|e| format!("FFmpeg install task failed: {}", e))?;

    if let Err(e) = &result {
        let _ = app_handle.emit("ffmpeg-install-progress", format!("Error: {}", e));
    }
    result.map(|_| true)
}

// Install FFmpeg using platform-specific package manager
#[tauri::command]
async fn install_ffmpeg(app_handle: tauri::AppHandle) -> Result<bool, String> {
    run_ffmpeg_install(app_handle, false).await
}

// Reinstall FFmpeg (forces a reinstall where the package manager supports it)
#[tauri::command]
async fn reinstall_ffmpeg(app_handle: tauri::AppHandle) -> Result<bool, String> {
    run_ffmpeg_install(app_handle, true).await
}

// Open the webview inspector (the "devtools" Cargo feature enables it in release builds)
#[tauri::command]
fn open_devtools(window: tauri::WebviewWindow) {
    window.open_devtools();
}

/// Strip an optional data-URL prefix and decode base64 (tolerates url-safe chars and missing padding)
fn decode_base64_payload(data: &str) -> Result<Vec<u8>, String> {
    use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};

    let payload = if data.starts_with("data:") {
        match data.find(',') {
            Some(comma_pos) => &data[comma_pos + 1..],
            None => return Err("Invalid data URL format - no comma found".to_string()),
        }
    } else {
        data
    };

    let mut cleaned: String = payload
        .chars()
        .filter(|c| !c.is_whitespace())
        .map(|c| match c {
            '-' => '+',
            '_' => '/',
            other => other,
        })
        .collect();
    if cleaned.is_empty() {
        return Err("Base64 data is empty".to_string());
    }
    let remainder = cleaned.len() % 4;
    if remainder != 0 {
        cleaned.push_str(&"=".repeat(4 - remainder));
    }

    BASE64
        .decode(&cleaned)
        .map_err(|e| format!("Failed to decode base64: {}", e))
}

/// Pick the timestamp to grab: a random point after 10s for long videos, else 1s
async fn pick_frame_timestamp(input_path: &std::path::Path) -> String {
    let mut probe = no_window_cmd_async("ffprobe");
    probe
        .args([
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
        ])
        .arg(input_path);

    let duration = match probe.output().await {
        Ok(output) if output.status.success() => String::from_utf8_lossy(&output.stdout)
            .trim()
            .parse::<f64>()
            .ok(),
        _ => None,
    };

    match duration {
        Some(duration) if duration > 10.0 => {
            use std::time::{SystemTime, UNIX_EPOCH};
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let random_factor = (nanos % 1000) as f64 / 1000.0;
            let (start, end) = (10.0, duration - 1.0);
            let target = if end > start {
                start + random_factor * (end - start)
            } else {
                start
            };
            format!("{:.2}", target)
        }
        _ => "1".to_string(),
    }
}

/// File-path commands take paths from the webview. They are only ever chosen
/// through the native file dialog, but a compromised page could pass anything,
/// so each command only accepts absolute paths with the file types it needs.
const IMAGE_EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "gif", "webp", "bmp"];
const VIDEO_EXTENSIONS: &[&str] = &["mp4", "mov", "mkv", "webm", "avi", "m4v"];
const SAVE_EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "webp", "zip", "txt", "json"];
const MAX_LOCAL_READ_BYTES: u64 = 100 * 1024 * 1024;

fn check_user_path(path: &str, allowed: &[&str], what: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(path);
    if !path.is_absolute() {
        return Err(format!("{} path must be absolute", what));
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .unwrap_or_default();
    if !allowed.contains(&ext.as_str()) {
        return Err(format!("{} must be one of: {}", what, allowed.join(", ")));
    }
    Ok(path)
}

/// Read a local image chosen by the user (size-capped).
pub(crate) async fn read_local_image(path: &str) -> Result<Vec<u8>, String> {
    let path = check_user_path(path, IMAGE_EXTENSIONS, "Image file")?;
    let meta = tokio::fs::metadata(&path)
        .await
        .map_err(|e| format!("Failed to read image file {}: {}", path.display(), e))?;
    if !meta.is_file() || meta.len() > MAX_LOCAL_READ_BYTES {
        return Err(format!(
            "{} is not an image file under 100 MB",
            path.display()
        ));
    }
    tokio::fs::read(&path)
        .await
        .map_err(|e| format!("Failed to read image file {}: {}", path.display(), e))
}

#[tauri::command]
async fn generate_video_thumbnail(
    video_data: Option<String>,
    video_path: Option<String>,
) -> Result<String, String> {
    use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};

    let output_path = unique_temp_path("ssrm_video_frame", "png");

    let (input_path, cleanup_input) = if let Some(path_str) = video_path {
        let path = check_user_path(&path_str, VIDEO_EXTENSIONS, "Video file")?;
        if tokio::fs::metadata(&path).await.is_err() {
            return Err(format!("Video file not found at path: {}", path_str));
        }
        (path, false)
    } else if let Some(data) = video_data {
        let video_bytes = run_blocking(move || decode_base64_payload(&data)).await?;
        let temp_input_path = unique_temp_path("ssrm_video_input", "mp4");
        tokio::fs::write(&temp_input_path, &video_bytes)
            .await
            .map_err(|e| format!("Failed to write video to temp file: {}", e))?;
        (temp_input_path, true)
    } else {
        return Err("No video data or video path provided".to_string());
    };

    let timestamp = pick_frame_timestamp(&input_path).await;

    // -ss before -i seeks by keyframe instead of decoding every frame up to the timestamp
    let mut ffmpeg = no_window_cmd_async("ffmpeg");
    ffmpeg
        .args(["-y", "-ss", &timestamp, "-i"])
        .arg(&input_path)
        .args(["-frames:v", "1", "-f", "image2"])
        .arg(&output_path);
    let result = ffmpeg.output().await;

    if cleanup_input {
        let _ = tokio::fs::remove_file(&input_path).await;
    }

    let result = result.map_err(|e| {
        if e.kind() == std::io::ErrorKind::NotFound {
            "FFmpeg is not installed or not in PATH".to_string()
        } else {
            format!("Failed to run FFmpeg: {}", e)
        }
    })?;
    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("FFmpeg failed: {}", stderr));
    }

    let image_bytes = tokio::fs::read(&output_path)
        .await
        .map_err(|e| format!("Failed to read output image: {}", e))?;
    let _ = tokio::fs::remove_file(&output_path).await;

    Ok(format!(
        "data:image/png;base64,{}",
        BASE64.encode(&image_bytes)
    ))
}

// Read an image file from disk and return as base64 data URL
#[tauri::command]
async fn read_image_as_base64(image_path: String) -> Result<String, String> {
    use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};

    let image_bytes = read_local_image(&image_path).await?;
    let path = PathBuf::from(&image_path);

    let mime_type = match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .as_deref()
    {
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("gif") => "image/gif",
        Some("webp") => "image/webp",
        Some("bmp") => "image/bmp",
        _ => "image/png",
    };

    Ok(format!(
        "data:{};base64,{}",
        mime_type,
        BASE64.encode(&image_bytes)
    ))
}

// Generate batch thumbnail
#[tauri::command]
async fn generate_batch_thumbnail(background_url: String, month: String) -> Result<String, String> {
    image_gen::generate_batch_thumbnail(&background_url, &month).await
}

// Generate SSRM thumbnail
#[tauri::command]
async fn generate_ssrm_thumbnail(
    map_data: serde_json::Value,
    chosen_diff: String,
    star_ratings: serde_json::Value,
    background_image: String,
) -> Result<String, String> {
    let map_info: image_gen::SsrmMapInfo =
        serde_json::from_value(map_data).map_err(|e| format!("Failed to parse map data: {}", e))?;
    let ratings: image_gen::SsrmStarRating = serde_json::from_value(star_ratings)
        .map_err(|e| format!("Failed to parse star ratings: {}", e))?;
    image_gen::generate_ssrm_thumbnail(&map_info, &chosen_diff, &ratings, &background_image).await
}

// Generate playlist thumbnail
#[tauri::command]
async fn generate_playlist_thumbnail(
    background_url: String,
    month: String,
) -> Result<String, String> {
    image_gen::generate_playlist_thumbnail(&background_url, &month).await
}

// Generate card
#[tauri::command]
async fn generate_card(
    map_data: serde_json::Value,
    star_ratings: serde_json::Value,
    use_background: bool,
) -> Result<String, String> {
    let map_info: image_gen::MapInfo =
        serde_json::from_value(map_data).map_err(|e| format!("Failed to parse map data: {}", e))?;
    let ratings: image_gen::StarRating = serde_json::from_value(star_ratings)
        .map_err(|e| format!("Failed to parse star ratings: {}", e))?;
    image_gen::generate_card(&map_info, &ratings, use_background).await
}

// Generate reweight card
#[tauri::command]
async fn generate_reweight_card(
    map_data: serde_json::Value,
    old_star_ratings: serde_json::Value,
    new_star_ratings: serde_json::Value,
    chosen_diff: String,
) -> Result<String, String> {
    let map_info: image_gen::ReweightMapInfo =
        serde_json::from_value(map_data).map_err(|e| format!("Failed to parse map data: {}", e))?;
    let old_ratings: image_gen::OldStarRatings = serde_json::from_value(old_star_ratings)
        .map_err(|e| format!("Failed to parse old star ratings: {}", e))?;
    let new_ratings: image_gen::NewStarRatings = serde_json::from_value(new_star_ratings)
        .map_err(|e| format!("Failed to parse new star ratings: {}", e))?;
    image_gen::generate_reweight_card(&map_info, &old_ratings, &new_ratings, &chosen_diff).await
}

// Save file to disk
#[tauri::command]
async fn save_file(path: String, data_base64: String) -> Result<bool, String> {
    let path = check_user_path(&path, SAVE_EXTENSIONS, "Saved file")?;
    let bytes = run_blocking(move || decode_base64_payload(&data_base64)).await?;
    tokio::fs::write(&path, bytes)
        .await
        .map_err(|e| format!("Failed to write file: {}", e))?;
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    extend_path();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(updater::PendingUpdate::default())
        .invoke_handler(tauri::generate_handler![
            check_scoresaber,
            fetch_scoresaber,
            fetch_scoresaber_qualified_leaderboards,
            check_beatsaver,
            fetch_beatsaver,
            open_fonts_folder,
            install_fonts,
            check_ffmpeg,
            install_ffmpeg,
            reinstall_ffmpeg,
            open_devtools,
            updater::check_update,
            updater::install_update,
            generate_video_thumbnail,
            read_image_as_base64,
            generate_batch_thumbnail,
            generate_ssrm_thumbnail,
            generate_playlist_thumbnail,
            generate_card,
            generate_reweight_card,
            save_file,
            batch::generate_cards_zip,
            batch::cancel_card_batch,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
