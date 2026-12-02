use std::fs;
use std::path::{Path, PathBuf};
use std::str::FromStr;
use std::sync::Arc;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tauri::State;
use tiny_http::{Header, Method, Request, Response, Server};

const PROTOCOL_VERSION: &str = "2025-06-18";
const DEFAULT_PORT: u16 = 9127;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct McpConfig {
    pub enabled: bool,
    pub port: u16,
}

impl Default for McpConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            port: DEFAULT_PORT,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpStatus {
    pub enabled: bool,
    pub running: bool,
    pub port: u16,
    pub url: Option<String>,
    pub error: Option<String>,
}

pub struct McpRuntime {
    config: McpConfig,
    server: Option<Arc<Server>>,
    running: Arc<AtomicBool>,
    app_data_dir: PathBuf,
    error: Option<String>,
}

fn config_path(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join("mcp-config.json")
}

fn load_config(app_data_dir: &Path) -> McpConfig {
    let Ok(text) = fs::read_to_string(config_path(app_data_dir)) else {
        return McpConfig::default();
    };
    serde_json::from_str::<McpConfig>(&text).unwrap_or_default()
}

fn save_config(app_data_dir: &Path, config: &McpConfig) -> Result<(), String> {
    let text = serde_json::to_string_pretty(config).map_err(|e| e.to_string())?;
    fs::write(config_path(app_data_dir), text).map_err(|e| e.to_string())
}

fn current_data_dir(app_data_dir: &Path) -> PathBuf {
    let Ok(text) = fs::read_to_string(app_data_dir.join("config.json")) else {
        return app_data_dir.join("yResume");
    };
    let Ok(value) = serde_json::from_str::<Value>(&text) else {
        return app_data_dir.join("yResume");
    };
    value
        .get("dataDir")
        .and_then(Value::as_str)
        .filter(|dir| !dir.trim().is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| app_data_dir.join("yResume"))
}

fn status_of(runtime: &McpRuntime) -> McpStatus {
    let running = runtime.running.load(Ordering::SeqCst);
    McpStatus {
        enabled: runtime.config.enabled,
        running,
        port: runtime.config.port,
        url: running.then(|| format!("http://127.0.0.1:{}/mcp", runtime.config.port)),
        error: runtime.error.clone(),
    }
}

pub fn initialize(app_data_dir: PathBuf) -> Mutex<McpRuntime> {
    let config = load_config(&app_data_dir);
    let mut runtime = McpRuntime {
        config: config.clone(),
        server: None,
        running: Arc::new(AtomicBool::new(false)),
        app_data_dir,
        error: None,
    };
    if config.enabled {
        if let Err(error) = start_runtime(&mut runtime) {
            runtime.config.enabled = false;
            runtime.error = Some(error);
            let _ = save_config(&runtime.app_data_dir, &runtime.config);
        }
    }
    Mutex::new(runtime)
}

fn start_runtime(runtime: &mut McpRuntime) -> Result<(), String> {
    if runtime.running.load(Ordering::SeqCst) {
        return Ok(());
    }
    let port = runtime.config.port;
    let server = Arc::new(
        Server::http(("127.0.0.1", port))
            .map_err(|error| format!("无法监听端口 {port}：{error}"))?,
    );
    let running = Arc::clone(&runtime.running);
    running.store(true, Ordering::SeqCst);

    let server_thread = Arc::clone(&server);
    let app_data_dir = runtime.app_data_dir.clone();
    thread::spawn(move || {
        while running.load(Ordering::SeqCst) {
            match server_thread.recv_timeout(Duration::from_millis(200)) {
                Ok(Some(request)) => handle_request(request, &app_data_dir),
                Ok(None) => {}
                Err(_) => break,
            }
        }
    });

    runtime.server = Some(server);
    runtime.error = None;
    Ok(())
}

fn stop_runtime(runtime: &mut McpRuntime) {
    runtime.running.store(false, Ordering::SeqCst);
    if let Some(server) = runtime.server.take() {
        server.unblock();
    }
}

pub fn shutdown(runtime: &mut McpRuntime) {
    stop_runtime(runtime);
}

#[tauri::command]
pub fn mcp_status(state: State<'_, Mutex<McpRuntime>>) -> Result<McpStatus, String> {
    let runtime = state.lock().map_err(|e| e.to_string())?;
    Ok(status_of(&runtime))
}

#[tauri::command]
pub fn mcp_set_enabled(
    enabled: bool,
    state: State<'_, Mutex<McpRuntime>>,
) -> Result<McpStatus, String> {
    let mut runtime = state.lock().map_err(|e| e.to_string())?;
    if enabled {
        if let Err(error) = start_runtime(&mut runtime) {
            runtime.config.enabled = false;
            runtime.error = Some(error.clone());
            let _ = save_config(&runtime.app_data_dir, &runtime.config);
            return Err(error);
        }
    } else {
        stop_runtime(&mut runtime);
        runtime.error = None;
    }
    runtime.config.enabled = enabled;
    save_config(&runtime.app_data_dir, &runtime.config)?;
    Ok(status_of(&runtime))
}

#[tauri::command]
pub fn mcp_set_port(port: u16, state: State<'_, Mutex<McpRuntime>>) -> Result<McpStatus, String> {
    if !(1024..=65535).contains(&port) {
        return Err("端口需在 1024 到 65535 之间".into());
    }
    let mut runtime = state.lock().map_err(|e| e.to_string())?;
    let was_running = runtime.running.load(Ordering::SeqCst);
    stop_runtime(&mut runtime);
    runtime.config.port = port;
    save_config(&runtime.app_data_dir, &runtime.config)?;
    if was_running || runtime.config.enabled {
        if let Err(error) = start_runtime(&mut runtime) {
            runtime.config.enabled = false;
            runtime.error = Some(error.clone());
            let _ = save_config(&runtime.app_data_dir, &runtime.config);
            return Err(error);
        }
    } else {
        runtime.error = None;
    }
    Ok(status_of(&runtime))
}

fn header<'a>(request: &'a Request, name: &str) -> Option<&'a str> {
    request
        .headers()
        .iter()
        .find(|item| item.field.to_string().eq_ignore_ascii_case(name))
        .map(|item| item.value.as_str())
}

fn allow_origin(request: &Request) -> bool {
    let Some(origin) = header(request, "Origin") else {
        return true;
    };
    origin == "http://127.0.0.1"
        || origin.starts_with("http://127.0.0.1:")
        || origin == "http://localhost"
        || origin.starts_with("http://localhost:")
        || origin == "http://[::1]"
        || origin.starts_with("http://[::1]:")
}

fn json_header() -> Header {
    Header::from_str("Content-Type: application/json; charset=utf-8")
        .expect("valid JSON content type header")
}

fn allow_header() -> Header {
    Header::from_str("Allow: POST").expect("valid Allow header")
}

fn respond_json(request: Request, status: u16, value: &Value) {
    let body = serde_json::to_string(value).unwrap_or_else(|_| "{}".into());
    let response = Response::from_string(body)
        .with_status_code(status)
        .with_header(json_header());
    let _ = request.respond(response);
}

fn respond_empty(request: Request, status: u16, with_allow: bool) {
    let mut response = Response::empty(status);
    if with_allow {
        response = response.with_header(allow_header());
    }
    let _ = request.respond(response);
}

fn handle_request(request: Request, app_data_dir: &Path) {
    let path = request.url().split('?').next().unwrap_or("").to_string();
    if path != "/mcp" {
        respond_empty(request, 404, false);
        return;
    }
    if !allow_origin(&request) {
        respond_empty(request, 403, false);
        return;
    }

    let method = request.method().clone();
    match method {
        Method::Get => respond_empty(request, 405, true),
        Method::Post => {
            let mut request = request;
            if request
                .body_length()
                .is_some_and(|len| len > 5 * 1024 * 1024)
            {
                respond_empty(request, 413, false);
                return;
            }
            let mut body = String::new();
            if request.as_reader().read_to_string(&mut body).is_err() {
                respond_empty(request, 400, false);
                return;
            }
            let Ok(message) = serde_json::from_str::<Value>(&body) else {
                respond_empty(request, 400, false);
                return;
            };
            match handle_json_rpc(&message, &current_data_dir(app_data_dir).join("resumes")) {
                Some(response) => respond_json(request, 200, &response),
                None => respond_empty(request, 202, false),
            }
        }
        _ => respond_empty(request, 405, true),
    }
}

fn schema_document() -> Value {
    json!({
      "summary": "简历 JSON。顶层字段都可省略，应用打开时会补默认值；sections 是区块容器，blocks 可混排 text / entry / project 三种块。",
      "resume": {
        "name": "姓名",
        "role": "求职意向",
        "photo": "data:image/jpeg;base64,...（可选）",
        "summary": "一句话总结，支持 Markdown",
        "infos": [
          { "label": "电话", "value": "13800000000", "kind": "link", "icon": "lucide:phone" }
        ],
        "sections": [
          {
            "id": "projects",
            "title": "项目经历",
            "hidden": false,
            "column": "right",
            "blocks": [
              {
                "id": "p1",
                "kind": "project",
                "unit": "项目名称",
                "metaCenter": "担任角色",
                "metaRight": "时间",
                "metaBelow": "技术栈",
                "lines": ["- 项目描述与要点"]
              }
            ]
          }
        ],
        "theme": { "layout": "single" }
      },
      "blocks": {
        "text": {
          "kind": "text",
          "lines": ["- 一行一个要点", "普通行不带圆点"]
        },
        "entry": {
          "kind": "entry",
          "unit": "单位/学校/标题",
          "metaCenter": "标题中间，如职位/专业",
          "metaRight": "标题右侧，如时间",
          "metaBelow": "标题下方，如补充说明",
          "lines": ["- 要点"]
        },
        "project": {
          "kind": "project",
          "unit": "项目名称",
          "metaCenter": "担任角色",
          "metaRight": "时间",
          "metaBelow": "技术栈",
          "lines": ["- 项目描述与要点"]
        }
      },
      "notes": [
        "id 是文件名（不含 .json），由服务端校验和管理，data 里可省略",
        "infos[].kind 为 text 或 link；icon 用 Iconify 名称，如 lucide:phone、simple-icons:github",
        "lines 是 Markdown：'- ' 开头成列表，缩进两格形成嵌套",
        "photo 只接受 data:image/(png|jpeg|webp);base64 的 data URL",
        "theme 只需写要改的字段，layout 为 single 或 columns",
        "更新已有简历时先 get_resume，再带上 list_resumes 返回的 mtime 作为 expectedMtime"
      ]
    })
}

fn tool_definitions() -> Value {
    json!([
      {
        "name": "yresume_list_resumes",
        "title": "列出简历",
        "description": "列出 yResume 中已有简历的 id、姓名、求职意向和 mtime（毫秒），支持分页；mtime 可作为更新时的 expectedMtime。",
        "inputSchema": {
          "type": "object",
          "properties": {
            "limit": { "type": "integer", "minimum": 1, "maximum": 100, "default": 20 },
            "offset": { "type": "integer", "minimum": 0, "default": 0 }
          }
        },
        "annotations": { "readOnlyHint": true, "destructiveHint": false, "idempotentHint": true, "openWorldHint": false }
      },
      {
        "name": "yresume_get_resume",
        "title": "读取简历",
        "description": "按简历 id 读取原始 JSON（未补默认值），用于修改前取得现有内容；配合 list_resumes 的 mtime 做安全更新。",
        "inputSchema": {
          "type": "object",
          "properties": { "id": { "type": "string", "description": "简历 id，即文件名（不含 .json）" } },
          "required": ["id"]
        },
        "annotations": { "readOnlyHint": true, "destructiveHint": false, "idempotentHint": true, "openWorldHint": false }
      },
      {
        "name": "yresume_get_schema",
        "title": "读取简历结构",
        "description": "返回简历 JSON 的结构说明与示例，包括 sections[].blocks[] 的 text / entry / project 三种块。创建或大改简历前调用，避免猜错字段。",
        "inputSchema": { "type": "object", "properties": {} },
        "annotations": { "readOnlyHint": true, "destructiveHint": false, "idempotentHint": true, "openWorldHint": false }
      },
      {
        "name": "yresume_create_resume",
        "title": "创建简历",
        "description": "新建一份简历；id 省略时按姓名生成，重名自动追加序号。data 只需 name 与 role，其余字段可省略，应用打开时会补默认区块；结构见 yresume_get_schema。返回新文件的 mtime。",
        "inputSchema": {
          "type": "object",
          "properties": {
            "id": { "type": "string", "description": "可选，简历 id" },
            "data": { "type": "object", "description": "简历 JSON 对象，至少提供 name 与 role" }
          },
          "required": ["data"]
        },
        "annotations": { "readOnlyHint": false, "destructiveHint": false, "idempotentHint": false, "openWorldHint": false }
      },
      {
        "name": "yresume_update_resume",
        "title": "更新简历",
        "description": "用完整 JSON 覆盖指定简历；建议先 yresume_get_resume 再修改。带上 expectedMtime（来自 list_resumes / create_resume / 上次 update）时，文件已被应用改动会拒绝写入；省略则强制覆盖。",
        "inputSchema": {
          "type": "object",
          "properties": {
            "id": { "type": "string", "description": "简历 id" },
            "data": { "type": "object", "description": "完整简历 JSON 对象" },
            "expectedMtime": { "type": "integer", "description": "可选，期望的文件修改时间（毫秒）；不匹配则拒绝写入" }
          },
          "required": ["id", "data"]
        },
        "annotations": { "readOnlyHint": false, "destructiveHint": false, "idempotentHint": true, "openWorldHint": false }
      },
      {
        "name": "yresume_delete_resume",
        "title": "删除简历",
        "description": "删除指定简历文件，操作不可撤销。",
        "inputSchema": {
          "type": "object",
          "properties": { "id": { "type": "string", "description": "简历 id" } },
          "required": ["id"]
        },
        "annotations": { "readOnlyHint": false, "destructiveHint": true, "idempotentHint": false, "openWorldHint": false }
      }
    ])
}

fn tool_success(value: Value) -> Value {
    let text = serde_json::to_string_pretty(&value).unwrap_or_default();
    json!({
      "content": [{ "type": "text", "text": text }],
      "structuredContent": value,
      "isError": false
    })
}

fn tool_error(message: String) -> Value {
    json!({
      "content": [{ "type": "text", "text": message }],
      "isError": true
    })
}

fn handle_json_rpc(message: &Value, resume_dir: &Path) -> Option<Value> {
    let id = message.get("id").cloned().unwrap_or(Value::Null);
    let method = message.get("method").and_then(Value::as_str).unwrap_or("");
    if method.starts_with("notifications/") {
        return None;
    }

    let result = match method {
        "initialize" => json!({
          "protocolVersion": PROTOCOL_VERSION,
          "capabilities": { "tools": { "listChanged": false } },
          "serverInfo": { "name": "yresume", "title": "yResume", "version": "0.1.0" },
          "instructions": "管理本地 yResume 简历。修改前先读取；不确定结构时调用 yresume_get_schema；更新时带上 expectedMtime 可避免覆盖应用中的修改。写入后用户可在应用中刷新查看。"
        }),
        "ping" => json!({}),
        "tools/list" => json!({ "tools": tool_definitions() }),
        "tools/call" => {
            let params = message.get("params").cloned().unwrap_or(json!({}));
            let name = params.get("name").and_then(Value::as_str).unwrap_or("");
            let arguments = params.get("arguments").cloned().unwrap_or(json!({}));
            match call_tool(name, &arguments, resume_dir) {
                Ok(value) => tool_success(value),
                Err(error) => tool_error(error),
            }
        }
        _ => {
            return Some(json!({
              "jsonrpc": "2.0",
              "id": id,
              "error": { "code": -32601, "message": format!("未知方法：{method}") }
            }));
        }
    };

    Some(json!({ "jsonrpc": "2.0", "id": id, "result": result }))
}

fn validate_id(raw: &str) -> Result<String, String> {
    let id = raw.trim();
    if id.is_empty() {
        return Err("简历 id 不能为空".into());
    }
    if id.chars().count() > 80 {
        return Err("简历 id 不能超过 80 个字符".into());
    }
    if id.starts_with('.') {
        return Err("简历 id 不能以 . 开头".into());
    }
    if id.contains(['\\', '/', ':', '*', '?', '"', '<', '>', '|']) {
        return Err("简历 id 含有非法字符".into());
    }
    if id.chars().any(char::is_control) {
        return Err("简历 id 含有控制字符".into());
    }
    if id.ends_with([' ', '.']) {
        return Err("简历 id 不能以空格或 . 结尾".into());
    }
    let upper = id.to_ascii_uppercase();
    let stem = upper.split('.').next().unwrap_or("");
    let reserved = [
        "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
        "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
    ];
    if reserved.contains(&stem) {
        return Err("简历 id 不能使用 Windows 保留名称".into());
    }
    Ok(id.to_string())
}

fn resume_path(dir: &Path, id: &str) -> PathBuf {
    dir.join(format!("{id}.json"))
}

fn json_text(value: &Value) -> Result<String, String> {
    serde_json::to_string_pretty(value).map_err(|e| e.to_string())
}

fn write_resume(dir: &Path, id: &str, raw: &Value) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let mut data = raw.clone();
    if !data.is_object() {
        return Err("简历数据必须是 JSON 对象".into());
    }
    let has_name = data
        .get("name")
        .and_then(Value::as_str)
        .is_some_and(|name| !name.trim().is_empty());
    if !has_name {
        data["name"] = json!(id);
    }
    if data.get("role").is_none() {
        data["role"] = json!("");
    }
    let temp = dir.join(format!(
        ".{id}.{}.tmp",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos()
    ));
    fs::write(&temp, json_text(&data)?).map_err(|e| e.to_string())?;
    fs::rename(&temp, resume_path(dir, id)).map_err(|e| e.to_string())
}

fn read_resume(dir: &Path, id: &str) -> Result<Value, String> {
    let text = fs::read_to_string(resume_path(dir, id)).map_err(|_| format!("简历不存在：{id}"))?;
    serde_json::from_str(&text).map_err(|e| format!("简历 JSON 无效：{e}"))
}

fn modified_ms(path: &Path) -> Option<i64> {
    fs::metadata(path)
        .ok()
        .and_then(|meta| meta.modified().ok())
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as i64)
}

fn mtime_of(path: &Path) -> i64 {
    modified_ms(path).unwrap_or(0)
}

fn list_resumes(dir: &Path, limit: usize, offset: usize) -> Result<Value, String> {
    let mut items = Vec::new();
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if !name.to_ascii_lowercase().ends_with(".json") {
                continue;
            }
            let id = name
                .get(..name.len().saturating_sub(5))
                .unwrap_or(&name)
                .to_string();
            let Ok(text) = fs::read_to_string(entry.path()) else {
                continue;
            };
            let Ok(value) = serde_json::from_str::<Value>(&text) else {
                continue;
            };
            items.push(json!({
              "id": id,
              "name": value.get("name").and_then(Value::as_str).unwrap_or(""),
              "role": value.get("role").and_then(Value::as_str).unwrap_or(""),
              "mtime": mtime_of(&entry.path())
            }));
        }
    }
    items.sort_by(|a, b| {
        b.get("mtime")
            .and_then(Value::as_i64)
            .unwrap_or(0)
            .cmp(&a.get("mtime").and_then(Value::as_i64).unwrap_or(0))
    });
    let total = items.len();
    let page: Vec<Value> = items.into_iter().skip(offset).take(limit).collect();
    let has_more = offset + page.len() < total;
    Ok(json!({
      "items": page,
      "totalCount": total,
      "hasMore": has_more,
      "nextOffset": if has_more { json!(offset + page.len()) } else { Value::Null }
    }))
}

fn call_tool(name: &str, args: &Value, dir: &Path) -> Result<Value, String> {
    match name {
        "yresume_list_resumes" => {
            let limit = args.get("limit").and_then(Value::as_u64).unwrap_or(20) as usize;
            let offset = args.get("offset").and_then(Value::as_u64).unwrap_or(0) as usize;
            list_resumes(dir, limit.clamp(1, 100), offset)
        }
        "yresume_get_resume" => {
            let id = validate_id(args.get("id").and_then(Value::as_str).unwrap_or(""))?;
            read_resume(dir, &id)
        }
        "yresume_get_schema" => Ok(schema_document()),
        "yresume_create_resume" => {
            let data = args
                .get("data")
                .ok_or_else(|| "缺少 data 参数".to_string())?;
            let base = args
                .get("id")
                .and_then(Value::as_str)
                .map(str::to_string)
                .or_else(|| data.get("name").and_then(Value::as_str).map(str::to_string))
                .unwrap_or_else(|| "未命名简历".into());
            let base = validate_id(&base)?;
            let mut id = base.clone();
            for index in 2..=100 {
                if !resume_path(dir, &id).exists() {
                    break;
                }
                id = validate_id(&format!("{base}-{index}"))?;
            }
            write_resume(dir, &id, data)?;
            Ok(json!({ "id": id, "created": true, "mtime": mtime_of(&resume_path(dir, &id)) }))
        }
        "yresume_update_resume" => {
            let id = validate_id(args.get("id").and_then(Value::as_str).unwrap_or(""))?;
            let data = args
                .get("data")
                .ok_or_else(|| "缺少 data 参数".to_string())?;
            let path = resume_path(dir, &id);
            if !path.exists() {
                return Err(format!("简历不存在：{id}"));
            }
            if let Some(value) = args.get("expectedMtime") {
                let expected = value
                    .as_i64()
                    .ok_or_else(|| "expectedMtime 需为整数（毫秒时间戳）".to_string())?;
                let current =
                    modified_ms(&path).ok_or_else(|| format!("无法读取简历修改时间：{id}"))?;
                if current != expected {
                    return Err(format!(
                        "简历已被修改（当前 mtime 为 {current}），请重新读取后再写入；如确认覆盖可省略 expectedMtime"
                    ));
                }
            }
            write_resume(dir, &id, data)?;
            Ok(json!({ "id": id, "updated": true, "mtime": mtime_of(&path) }))
        }
        "yresume_delete_resume" => {
            let id = validate_id(args.get("id").and_then(Value::as_str).unwrap_or(""))?;
            fs::remove_file(resume_path(dir, &id)).map_err(|_| format!("简历不存在：{id}"))?;
            Ok(json!({ "id": id, "deleted": true }))
        }
        _ => Err(format!("未知工具：{name}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_resume_ids() {
        assert_eq!(validate_id("  数据开发  ").unwrap(), "数据开发");
        assert!(validate_id("a/b").is_err());
        assert!(validate_id("CON").is_err());
        assert!(validate_id(".hidden").is_err());
    }

    #[test]
    fn initialize_and_tools_list() {
        let url = Path::new("unused");
        let init = handle_json_rpc(
            &json!({"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}),
            url,
        )
        .unwrap();
        assert_eq!(init["result"]["protocolVersion"], json!(PROTOCOL_VERSION));

        let listed =
            handle_json_rpc(&json!({"jsonrpc":"2.0","id":2,"method":"tools/list"}), url).unwrap();
        assert_eq!(listed["result"]["tools"].as_array().unwrap().len(), 6);
    }

    #[test]
    fn schema_describes_all_block_kinds() {
        let schema = call_tool("yresume_get_schema", &json!({}), Path::new("unused")).unwrap();
        assert_eq!(schema["blocks"]["text"]["kind"], json!("text"));
        assert_eq!(schema["blocks"]["entry"]["kind"], json!("entry"));
        assert_eq!(schema["blocks"]["project"]["kind"], json!("project"));
        assert!(schema["resume"]["sections"].is_array());
    }

    #[test]
    fn update_rejects_stale_mtime_unless_omitted() {
        let dir = std::env::temp_dir().join(format!(
            "yresume-mcp-conflict-test-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos()
        ));
        let created = call_tool(
            "yresume_create_resume",
            &json!({"id":"冲突","data":{"name":"冲突"}}),
            &dir,
        )
        .unwrap();
        let mtime = created["mtime"].as_i64().unwrap();

        let stale = call_tool(
            "yresume_update_resume",
            &json!({"id":"冲突","data":{"name":"冲突","role":"A"},"expectedMtime":1}),
            &dir,
        );
        assert!(stale.is_err());

        let updated = call_tool(
            "yresume_update_resume",
            &json!({"id":"冲突","data":{"name":"冲突","role":"B"},"expectedMtime":mtime}),
            &dir,
        )
        .unwrap();
        assert_eq!(updated["updated"], json!(true));
        let read = call_tool("yresume_get_resume", &json!({"id":"冲突"}), &dir).unwrap();
        assert_eq!(read["role"], json!("B"));

        let forced = call_tool(
            "yresume_update_resume",
            &json!({"id":"冲突","data":{"name":"冲突","role":"C"}}),
            &dir,
        )
        .unwrap();
        assert_eq!(forced["updated"], json!(true));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn crud_roundtrip() {
        let dir = std::env::temp_dir().join(format!(
            "yresume-mcp-test-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos()
        ));
        let created = call_tool(
            "yresume_create_resume",
            &json!({"id":"测试","data":{"name":"测试","role":"数据分析师"}}),
            &dir,
        )
        .unwrap();
        assert_eq!(created["id"], json!("测试"));

        let read = call_tool("yresume_get_resume", &json!({"id":"测试"}), &dir).unwrap();
        assert_eq!(read["role"], json!("数据分析师"));

        let updated = call_tool(
            "yresume_update_resume",
            &json!({"id":"测试","data":{"name":"测试","role":"数据开发"}}),
            &dir,
        )
        .unwrap();
        assert_eq!(updated["updated"], json!(true));

        let listed = call_tool("yresume_list_resumes", &json!({}), &dir).unwrap();
        assert_eq!(listed["totalCount"], json!(1));

        call_tool("yresume_delete_resume", &json!({"id":"测试"}), &dir).unwrap();
        assert!(!resume_path(&dir, "测试").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn config_defaults_off_and_persists_enabled_state() {
        let dir = std::env::temp_dir().join(format!(
            "yresume-mcp-config-test-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();

        assert!(!load_config(&dir).enabled);
        save_config(
            &dir,
            &McpConfig {
                enabled: true,
                port: 9200,
            },
        )
        .unwrap();

        let loaded = load_config(&dir);
        assert!(loaded.enabled);
        assert_eq!(loaded.port, 9200);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn shutdown_stops_runtime_without_changing_saved_preference() {
        let runtime = McpRuntime {
            config: McpConfig {
                enabled: true,
                port: DEFAULT_PORT,
            },
            server: None,
            running: Arc::new(AtomicBool::new(true)),
            app_data_dir: std::env::temp_dir(),
            error: None,
        };
        let mut runtime = runtime;
        shutdown(&mut runtime);

        assert!(!runtime.running.load(Ordering::SeqCst));
        assert!(runtime.config.enabled);
    }
}
