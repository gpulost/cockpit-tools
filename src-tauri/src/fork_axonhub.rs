//! Fork-only AxonHub integration.
//!
//! All secrets (API keys, internal endpoints) live in `<data_dir>/axonhub.json`
//! on the local machine only (file mode 0600). Nothing here ships defaults that
//! point at a real deployment.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::modules::{account, atomic_write};

const CONFIG_FILE: &str = "axonhub.json";
const SUFFIX_LEN: usize = 8;
const REQUEST_TIMEOUT_SECS: u64 = 12;

static FILE_LOCK: Mutex<()> = Mutex::new(());

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredKey {
    id: String,
    name: String,
    key: String,
    #[serde(default)]
    note: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredConfig {
    /// OpenAI-compatible base URL, e.g. `https://axonhub.example.com/v1`.
    #[serde(default)]
    base_url: String,
    /// Optional quota aggregation endpoint returning `{ accounts: [...] }`.
    #[serde(default)]
    quota_endpoint: String,
    #[serde(default)]
    keys: Vec<StoredKey>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KeyView {
    id: String,
    name: String,
    note: String,
    suffix: String,
    masked: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConfigView {
    base_url: String,
    quota_endpoint: String,
    keys: Vec<KeyView>,
    file_path: String,
}

#[derive(Debug, Clone, Serialize, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AccountView {
    key_id: Option<String>,
    name: String,
    suffix: String,
    /// `local`, `remote` or `both`.
    source: String,
    remaining: Option<f64>,
    quota_type: Option<String>,
    quota_status: Option<String>,
    quota_updated_at: Option<String>,
    models: Option<Vec<String>>,
    /// `ok`, `invalid`, `error`, `skipped` or `remote`.
    models_status: String,
    models_error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RefreshResult {
    accounts: Vec<AccountView>,
    quota_configured: bool,
    quota_ok: bool,
    quota_error: Option<String>,
    quota_last_poll_at: Option<String>,
    refreshed_at: String,
}

#[derive(Debug, Clone, Default, PartialEq)]
struct RemoteAccount {
    name: String,
    suffix: String,
    remaining: Option<f64>,
    quota_type: Option<String>,
    status: Option<String>,
    updated_at: Option<String>,
    models: Option<Vec<String>>,
    models_status: Option<String>,
}

#[derive(Debug, Clone, PartialEq)]
enum ModelsCheck {
    Ok(Vec<String>),
    Invalid(String),
    Error(String),
    Skipped,
}

fn config_path() -> Result<PathBuf, String> {
    Ok(account::get_data_dir()?.join(CONFIG_FILE))
}

fn read_config() -> Result<StoredConfig, String> {
    let path = config_path()?;
    match std::fs::read_to_string(&path) {
        Ok(raw) if raw.trim().is_empty() => Ok(StoredConfig::default()),
        Ok(raw) => serde_json::from_str(&raw).map_err(|e| format!("Invalid AxonHub config format: {e}")),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(StoredConfig::default()),
        Err(e) => Err(format!("Failed to read AxonHub config: {e}")),
    }
}

fn write_config(config: &StoredConfig) -> Result<(), String> {
    let path = config_path()?;
    let raw = serde_json::to_string_pretty(config).map_err(|e| format!("Failed to serialize AxonHub config: {e}"))?;
    atomic_write::write_secret_string_atomic(&path, &raw)
}

fn key_suffix(key: &str) -> String {
    let chars: Vec<char> = key.trim().chars().collect();
    let start = chars.len().saturating_sub(SUFFIX_LEN);
    chars[start..].iter().collect()
}

fn mask_key(key: &str) -> String {
    let trimmed = key.trim();
    let prefix: String = trimmed.chars().take(3).collect();
    format!("{prefix}…{}", key_suffix(trimmed))
}

fn to_view(config: &StoredConfig) -> Result<ConfigView, String> {
    Ok(ConfigView {
        base_url: config.base_url.clone(),
        quota_endpoint: config.quota_endpoint.clone(),
        keys: config
            .keys
            .iter()
            .map(|k| KeyView {
                id: k.id.clone(),
                name: k.name.clone(),
                note: k.note.clone(),
                suffix: key_suffix(&k.key),
                masked: mask_key(&k.key),
            })
            .collect(),
        file_path: config_path()?.to_string_lossy().to_string(),
    })
}

fn mutate_config(edit: impl FnOnce(&mut StoredConfig) -> Result<(), String>) -> Result<ConfigView, String> {
    let _guard = FILE_LOCK.lock().map_err(|_| "AxonHub config lock unavailable".to_string())?;
    let mut config = read_config()?;
    edit(&mut config)?;
    write_config(&config)?;
    to_view(&config)
}

fn normalize_url(raw: &str) -> String {
    raw.trim().trim_end_matches('/').to_string()
}

fn json_str(value: &Value, key: &str) -> Option<String> {
    value.get(key).and_then(|v| v.as_str()).map(|s| s.to_string())
}

fn json_f64(value: &Value, key: &str) -> Option<f64> {
    match value.get(key)? {
        Value::Number(n) => n.as_f64(),
        Value::String(s) => s.trim().parse::<f64>().ok(),
        _ => None,
    }
}

fn parse_remote_accounts(payload: &Value) -> Vec<RemoteAccount> {
    let Some(list) = payload.get("accounts").and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    list.iter()
        .filter_map(|item| {
            let suffix = json_str(item, "suffix").unwrap_or_default();
            let name = json_str(item, "name").unwrap_or_default();
            if suffix.is_empty() && name.is_empty() {
                return None;
            }
            let models = item.get("models").and_then(|v| v.as_array()).map(|arr| {
                arr.iter()
                    .filter_map(|m| m.as_str().map(|s| s.to_string()))
                    .collect::<Vec<_>>()
            });
            Some(RemoteAccount {
                name,
                suffix,
                remaining: json_f64(item, "remaining").or_else(|| json_f64(item, "remaining_usd")),
                quota_type: json_str(item, "quota_type"),
                status: json_str(item, "status"),
                updated_at: json_str(item, "updated_at"),
                models,
                models_status: json_str(item, "models_status"),
            })
        })
        .collect()
}

fn merge_accounts(
    keys: &[StoredKey],
    checks: &HashMap<String, ModelsCheck>,
    remote: &[RemoteAccount],
) -> Vec<AccountView> {
    let mut remote_by_suffix: HashMap<String, &RemoteAccount> = HashMap::new();
    for item in remote {
        if !item.suffix.is_empty() {
            remote_by_suffix.insert(item.suffix.clone(), item);
        }
    }

    let mut used_suffixes = std::collections::HashSet::new();
    let mut accounts = Vec::new();

    for key in keys {
        let suffix = key_suffix(&key.key);
        let matched = remote_by_suffix.get(&suffix).copied();
        if matched.is_some() {
            used_suffixes.insert(suffix.clone());
        }
        let (models, models_status, models_error) = match checks.get(&key.id) {
            Some(ModelsCheck::Ok(list)) => (Some(list.clone()), "ok".to_string(), None),
            Some(ModelsCheck::Invalid(err)) => (None, "invalid".to_string(), Some(err.clone())),
            Some(ModelsCheck::Error(err)) => {
                if let Some(remote_models) = matched.and_then(|m| m.models.clone()) {
                    (Some(remote_models), "remote".to_string(), None)
                } else {
                    (None, "error".to_string(), Some(err.clone()))
                }
            }
            Some(ModelsCheck::Skipped) | None => (
                matched.and_then(|m| m.models.clone()),
                if matched.and_then(|m| m.models.as_ref()).is_some() { "remote" } else { "skipped" }.to_string(),
                None,
            ),
        };
        accounts.push(AccountView {
            key_id: Some(key.id.clone()),
            name: if key.name.trim().is_empty() {
                matched.map(|m| m.name.clone()).unwrap_or_else(|| suffix.clone())
            } else {
                key.name.clone()
            },
            suffix: suffix.clone(),
            source: if matched.is_some() { "both" } else { "local" }.to_string(),
            remaining: matched.and_then(|m| m.remaining),
            quota_type: matched.and_then(|m| m.quota_type.clone()),
            quota_status: matched.and_then(|m| m.status.clone()),
            quota_updated_at: matched.and_then(|m| m.updated_at.clone()),
            models,
            models_status,
            models_error,
        });
    }

    for item in remote {
        if !item.suffix.is_empty() && used_suffixes.contains(&item.suffix) {
            continue;
        }
        accounts.push(AccountView {
            key_id: None,
            name: item.name.clone(),
            suffix: item.suffix.clone(),
            source: "remote".to_string(),
            remaining: item.remaining,
            quota_type: item.quota_type.clone(),
            quota_status: item.status.clone(),
            quota_updated_at: item.updated_at.clone(),
            models: item.models.clone(),
            models_status: if item.models.is_some() { "remote".to_string() } else {
                item.models_status.clone().unwrap_or_else(|| "skipped".to_string())
            },
            models_error: None,
        });
    }

    accounts
}

fn http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
        .build()
        .map_err(|e| format!("Failed to create HTTP client: {e}"))
}

async fn check_models(client: &reqwest::Client, base_url: &str, key: &str) -> ModelsCheck {
    if base_url.is_empty() {
        return ModelsCheck::Skipped;
    }
    let response = match client
        .get(format!("{base_url}/models"))
        .bearer_auth(key.trim())
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => return ModelsCheck::Error(e.to_string()),
    };
    let status = response.status();
    if status == reqwest::StatusCode::UNAUTHORIZED || status == reqwest::StatusCode::FORBIDDEN {
        return ModelsCheck::Invalid(format!("HTTP {}", status.as_u16()));
    }
    if !status.is_success() {
        return ModelsCheck::Error(format!("HTTP {}", status.as_u16()));
    }
    match response.json::<Value>().await {
        Ok(body) => {
            let models = body
                .get("data")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| json_str(m, "id"))
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            ModelsCheck::Ok(models)
        }
        Err(e) => ModelsCheck::Error(format!("Failed to parse model list: {e}")),
    }
}

async fn fetch_quota(client: &reqwest::Client, endpoint: &str) -> Result<(Vec<RemoteAccount>, Option<String>), String> {
    let response = client.get(endpoint).send().await.map_err(|e| e.to_string())?;
    let status = response.status();
    if !status.is_success() {
        return Err(format!("HTTP {}", status.as_u16()));
    }
    let body: Value = response.json().await.map_err(|e| format!("Failed to parse quota data: {e}"))?;
    Ok((parse_remote_accounts(&body), json_str(&body, "last_poll_at")))
}

#[tauri::command]
pub async fn axonhub_get_config() -> Result<ConfigView, String> {
    let _guard = FILE_LOCK.lock().map_err(|_| "AxonHub config lock unavailable".to_string())?;
    to_view(&read_config()?)
}

#[tauri::command]
pub async fn axonhub_save_settings(base_url: String, quota_endpoint: String) -> Result<ConfigView, String> {
    mutate_config(|config| {
        config.base_url = normalize_url(&base_url);
        config.quota_endpoint = quota_endpoint.trim().to_string();
        Ok(())
    })
}

#[tauri::command]
pub async fn axonhub_upsert_key(
    id: Option<String>,
    name: String,
    key: Option<String>,
    note: Option<String>,
) -> Result<ConfigView, String> {
    mutate_config(|config| {
        let new_key = key.map(|k| k.trim().to_string()).filter(|k| !k.is_empty());
        let note = note.unwrap_or_default().trim().to_string();
        let name = name.trim().to_string();
        if let Some(existing_id) = id.filter(|v| !v.is_empty()) {
            let entry = config
                .keys
                .iter_mut()
                .find(|k| k.id == existing_id)
                .ok_or_else(|| "Key to edit was not found".to_string())?;
            entry.name = name;
            entry.note = note;
            if let Some(k) = new_key {
                entry.key = k;
            }
            return Ok(());
        }
        let k = new_key.ok_or_else(|| "API key is required".to_string())?;
        if config.keys.iter().any(|item| item.key == k) {
            return Err("API key already exists".to_string());
        }
        config.keys.push(StoredKey {
            id: uuid::Uuid::new_v4().to_string(),
            name,
            key: k,
            note,
        });
        Ok(())
    })
}

#[tauri::command]
pub async fn axonhub_delete_key(id: String) -> Result<ConfigView, String> {
    mutate_config(|config| {
        config.keys.retain(|k| k.id != id);
        Ok(())
    })
}

#[tauri::command]
pub async fn axonhub_reveal_key(id: String) -> Result<String, String> {
    let _guard = FILE_LOCK.lock().map_err(|_| "AxonHub config lock unavailable".to_string())?;
    read_config()?
        .keys
        .into_iter()
        .find(|k| k.id == id)
        .map(|k| k.key)
        .ok_or_else(|| "Key not found".to_string())
}

#[tauri::command]
pub async fn axonhub_refresh() -> Result<RefreshResult, String> {
    let config = {
        let _guard = FILE_LOCK.lock().map_err(|_| "AxonHub config lock unavailable".to_string())?;
        read_config()?
    };
    let client = http_client()?;
    let base_url = normalize_url(&config.base_url);
    let quota_endpoint = config.quota_endpoint.trim().to_string();

    let model_futures = config.keys.iter().map(|k| {
        let client = client.clone();
        let base_url = base_url.clone();
        let id = k.id.clone();
        let key = k.key.clone();
        async move { (id, check_models(&client, &base_url, &key).await) }
    });
    let quota_future = async {
        if quota_endpoint.is_empty() {
            None
        } else {
            Some(fetch_quota(&client, &quota_endpoint).await)
        }
    };

    let (checks, quota) = futures::join!(futures::future::join_all(model_futures), quota_future);
    let checks: HashMap<String, ModelsCheck> = checks.into_iter().collect();

    let (remote, quota_ok, quota_error, quota_last_poll_at) = match quota {
        None => (Vec::new(), false, None, None),
        Some(Ok((list, last))) => (list, true, None, last),
        Some(Err(e)) => (Vec::new(), false, Some(e), None),
    };

    Ok(RefreshResult {
        accounts: merge_accounts(&config.keys, &checks, &remote),
        quota_configured: !quota_endpoint.is_empty(),
        quota_ok,
        quota_error,
        quota_last_poll_at,
        refreshed_at: chrono::Utc::now().to_rfc3339(),
    })
}

pub fn map_locale_to_app_language(raw: &str) -> String {
    let cleaned = raw
        .trim()
        .split('.')
        .next()
        .unwrap_or("")
        .split('@')
        .next()
        .unwrap_or("")
        .replace('_', "-")
        .to_lowercase();
    if cleaned.is_empty() || cleaned == "c" || cleaned == "posix" {
        return "en".to_string();
    }
    if cleaned.starts_with("zh") {
        if cleaned.contains("hant")
            || cleaned.contains("-tw")
            || cleaned.contains("-hk")
            || cleaned.contains("-mo")
        {
            return "zh-tw".to_string();
        }
        return "zh-cn".to_string();
    }
    if cleaned.starts_with("pt") {
        return "pt-br".to_string();
    }
    let primary = cleaned.split('-').next().unwrap_or("");
    match primary {
        "en" | "ja" | "es" | "de" | "fr" | "ru" | "ko" | "it" | "tr" | "pl" | "cs" | "vi"
        | "ar" | "id" => primary.to_string(),
        _ => "en".to_string(),
    }
}

/// Detect the OS preferred language for initial app defaults.
pub fn detect_system_language() -> String {
    #[cfg(target_os = "macos")]
    {
        if let Ok(output) = std::process::Command::new("defaults")
            .args(["read", "-g", "AppleLanguages"])
            .output()
        {
            if output.status.success() {
                let stdout = String::from_utf8_lossy(&output.stdout);
                for line in stdout.lines() {
                    let trimmed = line.trim().trim_end_matches(',').trim_matches('"').trim();
                    if trimmed.is_empty() || trimmed == "(" || trimmed == ")" {
                        continue;
                    }
                    return map_locale_to_app_language(trimmed);
                }
            }
        }
    }

    for var in ["LC_ALL", "LC_MESSAGES", "LANG"] {
        if let Ok(val) = std::env::var(var) {
            let trimmed = val.trim();
            if !trimmed.is_empty() {
                return map_locale_to_app_language(trimmed);
            }
        }
    }

    "en".to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn key(id: &str, name: &str, value: &str) -> StoredKey {
        StoredKey { id: id.into(), name: name.into(), key: value.into(), note: String::new() }
    }

    #[test]
    fn suffix_and_mask_never_expose_full_key() {
        let k = "ah-0000000000000000000000000000aaaa1111";
        assert_eq!(key_suffix(k), "aaaa1111");
        assert_eq!(mask_key(k), "ah-…aaaa1111");
    }

    #[test]
    fn parses_remote_payload() {
        let payload = serde_json::json!({
            "last_poll_at": "2000-01-01T00:00:00+00:00",
            "accounts": [
                { "name": "alpha", "suffix": "aaaa1111", "remaining": 12.5, "quota_type": "cost", "status": "ok", "models": ["m1", "m2"] },
                { "name": "beta", "suffix": "bbbb2222", "remaining": null, "quota_type": "unlimited", "status": "stale", "models": null, "models_status": "error" }
            ]
        });
        let list = parse_remote_accounts(&payload);
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].remaining, Some(12.5));
        assert_eq!(list[0].models.as_ref().map(|m| m.len()), Some(2));
        assert_eq!(list[1].remaining, None);
        assert_eq!(list[1].models_status.as_deref(), Some("error"));
    }

    #[test]
    fn merges_local_keys_with_remote_quota_by_suffix() {
        let keys = vec![
            key("1", "mine", "ah-xxxxxxxxxxxxxxxxaaaa1111"),
            key("2", "", "ah-yyyyyyyyyyyyyyyycccc3333"),
        ];
        let mut checks = HashMap::new();
        checks.insert("1".to_string(), ModelsCheck::Ok(vec!["m1".into()]));
        checks.insert("2".to_string(), ModelsCheck::Invalid("HTTP 401".into()));
        let remote = vec![
            RemoteAccount { name: "alpha".into(), suffix: "aaaa1111".into(), remaining: Some(5.0), quota_type: Some("cost".into()), ..Default::default() },
            RemoteAccount { name: "beta".into(), suffix: "bbbb2222".into(), remaining: Some(7.0), ..Default::default() },
        ];
        let merged = merge_accounts(&keys, &checks, &remote);
        assert_eq!(merged.len(), 3);
        assert_eq!(merged[0].source, "both");
        assert_eq!(merged[0].remaining, Some(5.0));
        assert_eq!(merged[0].models_status, "ok");
        assert_eq!(merged[1].source, "local");
        assert_eq!(merged[1].name, "cccc3333");
        assert_eq!(merged[1].models_status, "invalid");
        assert_eq!(merged[2].source, "remote");
        assert_eq!(merged[2].name, "beta");
        assert_eq!(merged[2].key_id, None);
    }

    #[test]
    fn falls_back_to_remote_models_when_direct_model_check_errors() {
        let keys = vec![
            key("1", "lk", "ah-xxxxxxxxxxxxxxxxaaaa1111"),
            key("2", "local-only", "ah-yyyyyyyyyyyyyyyycccc3333"),
        ];
        let mut checks = HashMap::new();
        checks.insert("1".to_string(), ModelsCheck::Error("TLS handshake failed".into()));
        checks.insert("2".to_string(), ModelsCheck::Error("TLS handshake failed".into()));
        let remote = vec![RemoteAccount {
            name: "lk".into(),
            suffix: "aaaa1111".into(),
            remaining: Some(73.48),
            quota_type: Some("cost".into()),
            models: Some(vec!["m1".into(), "m2".into()]),
            models_status: Some("ok".into()),
            ..Default::default()
        }];
        let merged = merge_accounts(&keys, &checks, &remote);
        assert_eq!(merged[0].models_status, "remote");
        assert_eq!(merged[0].models_error, None);
        assert_eq!(merged[0].models, Some(vec!["m1".into(), "m2".into()]));
        assert_eq!(merged[1].models_status, "error");
        assert_eq!(merged[1].models, None);
        assert!(merged[1].models_error.is_some());
    }

    #[test]
    fn maps_system_locales_to_supported_app_languages() {
        assert_eq!(map_locale_to_app_language("en-CN"), "en");
        assert_eq!(map_locale_to_app_language("en_US.UTF-8"), "en");
        assert_eq!(map_locale_to_app_language("zh-Hans-CN"), "zh-cn");
        assert_eq!(map_locale_to_app_language("zh_CN.UTF-8"), "zh-cn");
        assert_eq!(map_locale_to_app_language("zh-Hant-TW"), "zh-tw");
        assert_eq!(map_locale_to_app_language("ja-JP"), "ja");
        assert_eq!(map_locale_to_app_language("pt_BR.UTF-8"), "pt-br");
        assert_eq!(map_locale_to_app_language("C"), "en");
    }
}
