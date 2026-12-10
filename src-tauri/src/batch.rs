// Native batch card generation.
//
// Replaces the old JS loop (fetch one map -> render -> base64 -> atob -> JSZip ->
// base64 -> save_file). Map data is fetched from BeatSaver in chunks of 50 hashes,
// cards are rendered concurrently, and the zip is written straight to disk.

use crate::image_gen::{
    self, utils::http_client, utils::run_blocking, NewStarRatings, OldStarRatings,
};
use futures_util::stream::{self, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::io::Write;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::Emitter;

const BEATSAVER_API: &str = "https://api.beatsaver.com";
/// BeatSaver accepts up to 50 comma-separated hashes per request
const HASH_CHUNK: usize = 50;
/// Cards rendered at the same time
const RENDER_CONCURRENCY: usize = 4;

static CANCEL_BATCH: AtomicBool = AtomicBool::new(false);

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct BatchCardItem {
    /// "map" or "reweight"
    pub kind: String,
    pub song_hash: String,
    /// Map cards: ratings object with ES/NOR/HARD/EX/EXP keys
    pub star_ratings: Option<Value>,
    /// Reweight cards: difficulty key (ES/NOR/HARD/EX/EXP) and old/new stars
    pub diff: Option<String>,
    pub old_stars: Option<String>,
    pub new_stars: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchFailure {
    pub song_hash: String,
    pub error: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchResult {
    pub generated: usize,
    pub failed: Vec<BatchFailure>,
    pub cancelled: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct BatchProgress {
    done: usize,
    total: usize,
    stage: &'static str,
}

async fn get_with_retry(url: &str) -> Result<reqwest::Response, String> {
    let mut attempt = 0;
    loop {
        let response = http_client()
            .get(url)
            .send()
            .await
            .map_err(|e| format!("Request failed: {}", e))?;
        if response.status().as_u16() == 429 && attempt < 3 {
            attempt += 1;
            tokio::time::sleep(Duration::from_secs(2)).await;
            continue;
        }
        if !response.status().is_success() {
            return Err(format!("BeatSaver API error: {}", response.status()));
        }
        return Ok(response);
    }
}

/// Fetch BeatSaver map data for many hashes. Keys are lowercase hashes.
async fn fetch_maps_by_hash(hashes: &[String]) -> HashMap<String, Value> {
    let mut result = HashMap::new();
    let chunks: Vec<Vec<String>> = hashes.chunks(HASH_CHUNK).map(|c| c.to_vec()).collect();

    let fetched: Vec<Option<Value>> = stream::iter(chunks.into_iter().map(|chunk| async move {
        let url = format!("{}/maps/hash/{}", BEATSAVER_API, chunk.join(","));
        let response = get_with_retry(&url).await.ok()?;
        response.json::<Value>().await.ok()
    }))
    .buffer_unordered(2)
    .collect()
    .await;

    for value in fetched.iter() {
        let Some(value) = value else { continue };
        if value.get("id").is_some() && value.get("metadata").is_some() {
            // Single map response
            if let Some(hash) = value.pointer("/versions/0/hash").and_then(|h| h.as_str()) {
                result.insert(hash.to_lowercase(), value.clone());
            }
        } else if let Some(obj) = value.as_object() {
            // Multi-hash response: { "<hash>": map | null, ... }
            for (hash, map) in obj {
                if !map.is_null() {
                    result.insert(hash.to_lowercase(), map.clone());
                }
            }
        }
    }

    // Anything missing (a failed chunk, or a hash BeatSaver keyed differently): fetch one by one
    let missing: Vec<String> = hashes
        .iter()
        .filter(|h| !result.contains_key(&h.to_lowercase()))
        .cloned()
        .collect();
    let singles: Vec<(String, Option<Value>)> =
        stream::iter(missing.into_iter().map(|hash| async move {
            let url = format!("{}/maps/hash/{}", BEATSAVER_API, hash);
            let value = match get_with_retry(&url).await {
                Ok(r) => r.json::<Value>().await.ok(),
                Err(_) => None,
            };
            (hash.to_lowercase(), value)
        }))
        .buffer_unordered(4)
        .collect()
        .await;
    for (hash, value) in singles {
        if let Some(v) = value {
            result.insert(hash, v);
        }
    }

    result
}

fn sanitize(name: &str) -> String {
    name.chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() {
                c.to_ascii_lowercase()
            } else {
                '_'
            }
        })
        .collect()
}

async fn render_reweight_card(
    item: &BatchCardItem,
    map: &Value,
) -> Result<(String, Vec<u8>), String> {
    let id = map.get("id").and_then(|v| v.as_str()).unwrap_or("unknown");
    let song_name = map
        .pointer("/metadata/songName")
        .and_then(|v| v.as_str())
        .unwrap_or("map");

    let diff = item.diff.clone().unwrap_or_else(|| "ES".to_string());
    let mut old = serde_json::Map::new();
    let mut new = serde_json::Map::new();
    old.insert(
        diff.clone(),
        Value::String(item.old_stars.clone().unwrap_or_default()),
    );
    new.insert(
        diff.clone(),
        Value::String(item.new_stars.clone().unwrap_or_default()),
    );
    let old: OldStarRatings =
        serde_json::from_value(Value::Object(old)).map_err(|e| e.to_string())?;
    let new: NewStarRatings =
        serde_json::from_value(Value::Object(new)).map_err(|e| e.to_string())?;
    let info: image_gen::ReweightMapInfo = serde_json::from_value(map.clone())
        .map_err(|e| format!("Failed to parse map data: {}", e))?;
    let png = image_gen::generate_reweight_card_png(&info, &old, &new, &diff).await?;
    Ok((format!("{}-{}-{}.png", sanitize(song_name), diff, id), png))
}

/// One rendered card: (file name, PNG bytes), or why it failed
type RenderResult = Result<(String, Vec<u8>), String>;

#[tauri::command]
pub fn cancel_card_batch() {
    CANCEL_BATCH.store(true, Ordering::SeqCst);
}

/// Generate many cards and write them to a zip at `output_path`.
/// Emits `card-batch-progress` events: { done, total, stage }.
#[tauri::command]
pub async fn generate_cards_zip(
    app_handle: tauri::AppHandle,
    items: Vec<BatchCardItem>,
    use_background: Option<bool>,
    output_path: String,
) -> Result<BatchResult, String> {
    CANCEL_BATCH.store(false, Ordering::SeqCst);
    let total = items.len();
    let use_background = use_background.unwrap_or(true);

    let emit = |done: usize, stage: &'static str| {
        let _ = app_handle.emit("card-batch-progress", BatchProgress { done, total, stage });
    };
    emit(0, "fetching");

    let unique_hashes: Vec<String> = {
        let mut seen = HashSet::new();
        items
            .iter()
            .map(|i| i.song_hash.to_lowercase())
            .filter(|h| seen.insert(h.clone()))
            .collect()
    };
    let maps = Arc::new(fetch_maps_by_hash(&unique_hashes).await);

    if CANCEL_BATCH.load(Ordering::SeqCst) {
        return Ok(BatchResult {
            generated: 0,
            failed: vec![],
            cancelled: true,
        });
    }

    let done = Arc::new(AtomicUsize::new(0));
    let results: Vec<(String, RenderResult)> = stream::iter(items.into_iter().map(|item| {
        let maps = Arc::clone(&maps);
        let done = Arc::clone(&done);
        let app_handle = app_handle.clone();
        async move {
            let result = if CANCEL_BATCH.load(Ordering::SeqCst) {
                Err("Cancelled".to_string())
            } else {
                match maps.get(&item.song_hash.to_lowercase()) {
                    Some(map) => {
                        if item.kind == "reweight" {
                            render_reweight_card(&item, map).await
                        } else {
                            render_map_card(&item, map, use_background).await
                        }
                    }
                    None => Err("Map not found on BeatSaver".to_string()),
                }
            };
            let n = done.fetch_add(1, Ordering::SeqCst) + 1;
            let _ = app_handle.emit(
                "card-batch-progress",
                BatchProgress {
                    done: n,
                    total,
                    stage: "rendering",
                },
            );
            (item.song_hash, result)
        }
    }))
    .buffer_unordered(RENDER_CONCURRENCY)
    .collect()
    .await;

    let cancelled = CANCEL_BATCH.load(Ordering::SeqCst);
    if cancelled {
        return Ok(BatchResult {
            generated: 0,
            failed: vec![],
            cancelled: true,
        });
    }

    let mut files = Vec::new();
    let mut failed = Vec::new();
    for (song_hash, result) in results {
        match result {
            Ok(file) => files.push(file),
            Err(error) => failed.push(BatchFailure { song_hash, error }),
        }
    }
    let generated = files.len();

    emit(total, "saving");
    run_blocking(move || write_zip(&output_path, files)).await?;

    Ok(BatchResult {
        generated,
        failed,
        cancelled: false,
    })
}

async fn render_map_card(
    item: &BatchCardItem,
    map: &Value,
    use_background: bool,
) -> Result<(String, Vec<u8>), String> {
    let id = map.get("id").and_then(|v| v.as_str()).unwrap_or("unknown");
    let song_name = map
        .pointer("/metadata/songName")
        .and_then(|v| v.as_str())
        .unwrap_or("map");
    let ratings: image_gen::StarRating = serde_json::from_value(
        item.star_ratings
            .clone()
            .unwrap_or(Value::Object(Default::default())),
    )
    .map_err(|e| format!("Failed to parse star ratings: {}", e))?;
    let info: image_gen::MapInfo = serde_json::from_value(map.clone())
        .map_err(|e| format!("Failed to parse map data: {}", e))?;
    let png = image_gen::generate_card_png(&info, &ratings, use_background).await?;
    Ok((format!("{}-{}.png", sanitize(song_name), id), png))
}

fn write_zip(output_path: &str, files: Vec<(String, Vec<u8>)>) -> Result<(), String> {
    use zip::write::SimpleFileOptions;

    let file = std::fs::File::create(output_path)
        .map_err(|e| format!("Failed to create zip file: {}", e))?;
    let mut zip = zip::ZipWriter::new(std::io::BufWriter::new(file));
    // PNGs are already compressed; storing them is much faster than deflating again
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored);

    let mut used = HashSet::new();
    for (name, bytes) in files {
        let mut unique = name.clone();
        let mut n = 2;
        while !used.insert(unique.clone()) {
            unique = name.replacen(".png", &format!("-{}.png", n), 1);
            n += 1;
        }
        zip.start_file(unique, options)
            .map_err(|e| format!("Failed to add file to zip: {}", e))?;
        zip.write_all(&bytes)
            .map_err(|e| format!("Failed to write zip entry: {}", e))?;
    }
    zip.finish()
        .map_err(|e| format!("Failed to finish zip: {}", e))?
        .flush()
        .map_err(|e| format!("Failed to flush zip: {}", e))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Hits BeatSaver; run with `cargo test -- --ignored`
    #[test]
    #[ignore]
    fn batch_fetch_render_and_zip() {
        tauri::async_runtime::block_on(async {
            let id_map: Value = http_client()
                .get(format!("{}/maps/latest?pageSize=6", BEATSAVER_API))
                .send()
                .await
                .unwrap()
                .json()
                .await
                .unwrap();
            let hashes: Vec<String> = id_map["docs"]
                .as_array()
                .unwrap()
                .iter()
                .map(|d| d["versions"][0]["hash"].as_str().unwrap().to_string())
                .collect();

            let start = std::time::Instant::now();
            let maps = fetch_maps_by_hash(&hashes).await;
            assert_eq!(maps.len(), hashes.len(), "every hash should resolve");
            println!("fetched {} maps in {:?}", maps.len(), start.elapsed());

            let start = std::time::Instant::now();
            let mut files = Vec::new();
            for hash in &hashes {
                let item = BatchCardItem {
                    kind: "map".into(),
                    song_hash: hash.clone(),
                    star_ratings: Some(serde_json::json!({ "EX": "8.5", "EXP": "Qualified" })),
                    diff: None,
                    old_stars: None,
                    new_stars: None,
                };
                files.push(
                    render_map_card(&item, &maps[&hash.to_lowercase()], true)
                        .await
                        .unwrap(),
                );
            }
            println!("rendered {} cards in {:?}", files.len(), start.elapsed());
            assert!(files.iter().all(|(_, png)| png.starts_with(b"\x89PNG")));

            let out = std::env::temp_dir().join("ssrm_batch_test.zip");
            write_zip(out.to_str().unwrap(), files).unwrap();
            let archive = zip::ZipArchive::new(std::fs::File::open(&out).unwrap()).unwrap();
            assert_eq!(archive.len(), hashes.len());
            let _ = std::fs::remove_file(out);
        });
    }
}
