use std::time::Duration;

fn validate_http_url(url: &str) -> Result<(), String> {
    let trimmed = url.trim();
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        Ok(())
    } else {
        Err("Only http:// and https:// endpoints are allowed.".to_string())
    }
}

/// Native CORS-free proxy for OpenAI-compatible chat completions (Ollama, LM Studio, DeepSeek, OpenAI, Gemini, etc.).
#[tauri::command]
async fn llm_chat_completion(
    endpoint: String,
    api_key: Option<String>,
    body_json: String,
    timeout_secs: Option<u64>,
) -> Result<String, String> {
    validate_http_url(&endpoint)?;

    let timeout = Duration::from_secs(timeout_secs.unwrap_or(90).clamp(5, 300));
    let client = reqwest::Client::builder()
        .timeout(timeout)
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {e}"))?;

    let mut req = client
        .post(endpoint.trim())
        .header("Content-Type", "application/json")
        .body(body_json);

    if let Some(key) = api_key {
        let trimmed = key.trim();
        if !trimmed.is_empty() {
            req = req.header("Authorization", format!("Bearer {trimmed}"));
        }
    }

    let resp = req
        .send()
        .await
        .map_err(|e| format!("Request failed: {e}"))?;

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("Failed reading response body: {e}"))?;

    if !status.is_success() {
        let snippet: String = text.chars().take(320).collect();
        return Err(format!("HTTP {status}: {snippet}"));
    }

    Ok(text)
}

/// Fetches installed Ollama models from /api/tags without browser CORS restrictions.
#[tauri::command]
async fn ollama_list_models(url: String) -> Result<String, String> {
    validate_http_url(&url)?;

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {e}"))?;

    let resp = client
        .get(url.trim())
        .send()
        .await
        .map_err(|e| format!("Cannot reach Ollama ({url}): {e}"))?;

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("Failed reading Ollama tags response: {e}"))?;

    if !status.is_success() {
        let snippet: String = text.chars().take(240).collect();
        return Err(format!("HTTP {status}: {snippet}"));
    }

    Ok(text)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            llm_chat_completion,
            ollama_list_models
        ])
        .run(tauri::generate_context!())
        .expect("error while running AntiSlop Studio");
}
