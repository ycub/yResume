use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::str::FromStr;
use std::sync::Arc;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::mpsc::{self, Sender};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tauri::{AppHandle, Emitter, State};
use tiny_http::{Header, Method, Request, Response, Server};

const PROTOCOL_VERSION: &str = "2025-06-18";
const DEFAULT_PORT: u16 = 9527;
/// 分页 / 导出都在 WebView 内完成，留出图标、贡献图与导出管线的时间
const PAGE_COUNT_TIMEOUT: Duration = Duration::from_secs(15);
const EXPORT_TIMEOUT: Duration = Duration::from_secs(60);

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

pub struct ExportedResume {
    pub name: String,
    pub path: String,
}

/// 依赖真实排版与 WebView 能力的任务：由 MCP 线程委托给运行中的前端执行。
pub trait WebViewTasks {
    fn page_count(&self, data: &Value) -> Result<u32, String>;
    fn export_resume(&self, id: &str, format: &str, data: &Value)
    -> Result<ExportedResume, String>;
    /// 写入成功后通知前端同步界面（kind 为 resume / master）
    fn notify_data_changed(&self, kind: &str, action: &str, id: Option<&str>);
}

pub struct WebViewBridge {
    app: AppHandle,
    next_request_id: AtomicU64,
    pending: Mutex<HashMap<u64, Sender<Result<Value, String>>>>,
}

impl WebViewBridge {
    pub fn new(app: AppHandle) -> Self {
        Self {
            app,
            next_request_id: AtomicU64::new(1),
            pending: Mutex::new(HashMap::new()),
        }
    }

    pub fn resolve(&self, request_id: u64, result: Result<Value, String>) {
        let sender = self
            .pending
            .lock()
            .ok()
            .and_then(|mut pending| pending.remove(&request_id));
        if let Some(sender) = sender {
            let _ = sender.send(result);
        }
    }

    fn discard(&self, request_id: u64) {
        if let Ok(mut pending) = self.pending.lock() {
            pending.remove(&request_id);
        }
    }

    fn request(&self, task: Value, timeout: Duration, label: &str) -> Result<Value, String> {
        let request_id = self.next_request_id.fetch_add(1, Ordering::SeqCst);
        let (sender, receiver) = mpsc::channel();
        self.pending
            .lock()
            .map_err(|_| "渲染任务状态已损坏".to_string())?
            .insert(request_id, sender);
        let payload = json!({ "requestId": request_id, "task": task });
        if let Err(error) = self.app.emit("mcp-render-task", payload) {
            self.discard(request_id);
            return Err(format!("无法请求{label}：{error}"));
        }
        match receiver.recv_timeout(timeout) {
            Ok(result) => result,
            Err(_) => {
                self.discard(request_id);
                Err(format!("{label}超时：请确认 yResume 窗口正常运行"))
            }
        }
    }
}

impl WebViewTasks for WebViewBridge {
    fn page_count(&self, data: &Value) -> Result<u32, String> {
        let result = self.request(
            json!({ "kind": "pageCount", "data": data }),
            PAGE_COUNT_TIMEOUT,
            "分页测量",
        )?;
        result
            .get("pages")
            .and_then(Value::as_u64)
            .filter(|pages| (1..=u32::MAX as u64).contains(pages))
            .map(|pages| pages as u32)
            .ok_or_else(|| "分页测量未返回有效页数".to_string())
    }

    fn export_resume(
        &self,
        id: &str,
        format: &str,
        data: &Value,
    ) -> Result<ExportedResume, String> {
        let result = self.request(
            json!({ "kind": "export", "id": id, "format": format, "data": data }),
            EXPORT_TIMEOUT,
            "导出",
        )?;
        let name = result
            .get("name")
            .and_then(Value::as_str)
            .filter(|value| !value.is_empty())
            .ok_or_else(|| "导出未返回文件名".to_string())?
            .to_string();
        let path = result
            .get("path")
            .and_then(Value::as_str)
            .filter(|value| !value.is_empty())
            .ok_or_else(|| "导出未返回文件路径".to_string())?
            .to_string();
        Ok(ExportedResume { name, path })
    }

    fn notify_data_changed(&self, kind: &str, action: &str, id: Option<&str>) {
        let _ = self.app.emit(
            "mcp-data-changed",
            json!({ "kind": kind, "action": action, "id": id }),
        );
    }
}

pub struct McpRuntime {
    config: McpConfig,
    server: Option<Arc<Server>>,
    running: Arc<AtomicBool>,
    bridge: Option<Arc<WebViewBridge>>,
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
        return app_data_dir.to_path_buf();
    };
    let Ok(value) = serde_json::from_str::<Value>(&text) else {
        return app_data_dir.to_path_buf();
    };
    value
        .get("dataDir")
        .and_then(Value::as_str)
        .filter(|dir| !dir.trim().is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| app_data_dir.to_path_buf())
}

fn current_master_id(app_data_dir: &Path) -> Option<String> {
    let text = fs::read_to_string(app_data_dir.join("config.json")).ok()?;
    let value = serde_json::from_str::<Value>(&text).ok()?;
    value
        .get("masterResumeId")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|id| !id.is_empty())
        .map(str::to_string)
}

/// 只改 masterResumeId，保留 config.json 里其余设置；临时文件 + 重命名避免写半截。
fn set_master_id(config_dir: &Path, id: &str) -> Result<(), String> {
    let path = config_dir.join("config.json");
    let mut config = fs::read_to_string(&path)
        .ok()
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .filter(Value::is_object)
        .unwrap_or_else(|| json!({ "schemaVersion": 1 }));
    config["masterResumeId"] = json!(id);
    fs::create_dir_all(config_dir).map_err(|e| e.to_string())?;
    let temp = config_dir.join(format!(
        ".config.{}.tmp",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos()
    ));
    fs::write(&temp, json_text(&config)?).map_err(|e| e.to_string())?;
    fs::rename(&temp, &path).map_err(|e| e.to_string())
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

pub fn initialize(app: AppHandle, app_data_dir: PathBuf) -> Mutex<McpRuntime> {
    let config = load_config(&app_data_dir);
    let mut runtime = McpRuntime {
        config: config.clone(),
        server: None,
        running: Arc::new(AtomicBool::new(false)),
        bridge: Some(Arc::new(WebViewBridge::new(app))),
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
    let bridge = runtime.bridge.clone();
    thread::spawn(move || {
        while running.load(Ordering::SeqCst) {
            match server_thread.recv_timeout(Duration::from_millis(200)) {
                Ok(Some(request)) => {
                    let tasks = bridge.as_deref().map(|bridge| bridge as &dyn WebViewTasks);
                    handle_request(request, &app_data_dir, tasks);
                }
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

/// 前端完成渲染任务后回填结果；只负责唤醒等待中的 MCP 请求。
#[tauri::command]
pub fn mcp_render_task_reply(
    request_id: u64,
    result: Option<Value>,
    error: Option<String>,
    state: State<'_, Mutex<McpRuntime>>,
) -> Result<(), String> {
    let outcome = match (result, error) {
        (Some(result), _) => Ok(result),
        (_, Some(error)) => Err(error),
        _ => Err("渲染任务未返回结果".into()),
    };
    let runtime = state.lock().map_err(|error| error.to_string())?;
    if let Some(bridge) = runtime.bridge.as_ref() {
        bridge.resolve(request_id, outcome);
    }
    Ok(())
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

fn handle_request(request: Request, app_data_dir: &Path, tasks: Option<&dyn WebViewTasks>) {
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
            match handle_json_rpc(
                &message,
                &current_data_dir(app_data_dir).join("resumes"),
                app_data_dir,
                tasks,
            ) {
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
                "metaCenter": "标题中间的内容",
                "metaRight": "标题右侧的内容",
                "metaBelow": "标题下方的内容",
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
          "metaCenter": "标题中间",
          "metaRight": "标题右侧",
          "metaBelow": "标题下方",
          "lines": ["- 要点"]
        },
        "project": {
          "kind": "project",
          "unit": "项目名称",
          "metaCenter": "标题中间",
          "metaRight": "标题右侧",
          "metaBelow": "标题下方",
          "lines": ["- 项目描述与要点"]
        }
      },
      "notes": [
        "id 是文件名（不含 .json），由服务端校验和管理，data 里可省略",
        "infos[].kind 为 text 或 link；icon 用 Iconify 名称，如 lucide:phone、simple-icons:github",
        "lines 是 Markdown：'- ' 开头成列表，缩进两格形成嵌套",
        "photo 只接受 data:image/(png|jpeg|webp);base64 的 data URL",
        "metaCenter / metaRight / metaBelow 只表示标题行的中间、右侧、下方三个位置，可放任意文字（职位、时间、技术栈等按需使用）",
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
        "name": "yresume_get_page_count",
        "title": "获取简历页数",
        "description": "测量指定简历按 A4 分页后的页数，结果与应用内分页预览一致（按主题页边距排版，包含 GitHub 贡献图）。测量在正在运行的 yResume 窗口内完成，应用未运行或窗口无响应时返回错误，而不是估算。",
        "inputSchema": {
          "type": "object",
          "properties": { "id": { "type": "string", "description": "简历 id，即文件名（不含 .json）" } },
          "required": ["id"]
        },
        "annotations": { "readOnlyHint": true, "destructiveHint": false, "idempotentHint": true, "openWorldHint": false }
      },
      {
        "name": "yresume_export_resume",
        "title": "导出简历",
        "description": "按简历 id 在运行中的 yResume 应用内导出文件，使用与应用内导出相同的排版与嵌入字体。format 为 pdf（默认，矢量、文字可选中）或 png（长图）。文件写入应用设置的导出目录（未设置时写入系统下载目录），重名自动追加序号；返回实际文件名与绝对路径。",
        "inputSchema": {
          "type": "object",
          "properties": {
            "id": { "type": "string", "description": "简历 id，即文件名（不含 .json）" },
            "format": { "type": "string", "enum": ["pdf", "png"], "default": "pdf", "description": "导出格式，默认 pdf" }
          },
          "required": ["id"]
        },
        "annotations": { "readOnlyHint": false, "destructiveHint": false, "idempotentHint": false, "openWorldHint": false }
      },
      {
        "name": "yresume_get_master_resume",
        "title": "读取主简历",
        "description": "读取用户指定的主简历（包含全部经历的唯一事实来源）及其 id。生成投递版本前先调用，以主简历为唯一依据挑选和改写内容，不得编造经历。",
        "inputSchema": { "type": "object", "properties": {} },
        "annotations": { "readOnlyHint": true, "destructiveHint": false, "idempotentHint": true, "openWorldHint": false }
      },
      {
        "name": "yresume_set_master_resume",
        "title": "设置主简历",
        "description": "把指定简历设为唯一事实来源的主简历（写入应用配置，覆盖当前主简历标记）。仅在用户明确要求更换主简历时调用，并在回复中说明改动了哪份。",
        "inputSchema": {
          "type": "object",
          "properties": { "id": { "type": "string", "description": "简历 id，即文件名（不含 .json）" } },
          "required": ["id"]
        },
        "annotations": { "readOnlyHint": false, "destructiveHint": false, "idempotentHint": true, "openWorldHint": false }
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

fn handle_json_rpc(
    message: &Value,
    resume_dir: &Path,
    config_dir: &Path,
    tasks: Option<&dyn WebViewTasks>,
) -> Option<Value> {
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
          "instructions": "管理本地 yResume 简历。修改前先读取；不确定结构时调用 yresume_get_schema；更新时带上 expectedMtime 可避免覆盖应用中的修改。生成投递版本：先 yresume_get_master_resume 取得主简历，只基于其中事实挑选、删减与改写，再用 yresume_create_resume 新建一份（不要覆盖主简历）；role 要改写为目标岗位的求职意向，不要继承主简历的空值；需要确认投递版本页数时调用 yresume_get_page_count（在应用的预览窗口内实测，不是估算）；需要 PDF/PNG 交付文件时调用 yresume_export_resume；仅当用户明确要求更换主简历时才调用 yresume_set_master_resume。写入/导出后用户可在应用中刷新查看。"
        }),
        "ping" => json!({}),
        "tools/list" => json!({ "tools": tool_definitions() }),
        "tools/call" => {
            let params = message.get("params").cloned().unwrap_or(json!({}));
            let name = params.get("name").and_then(Value::as_str).unwrap_or("");
            let arguments = params.get("arguments").cloned().unwrap_or(json!({}));
            match call_tool(name, &arguments, resume_dir, config_dir, tasks) {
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

fn notify(tasks: Option<&dyn WebViewTasks>, kind: &str, action: &str, id: Option<&str>) {
    if let Some(tasks) = tasks {
        tasks.notify_data_changed(kind, action, id);
    }
}

fn call_tool(
    name: &str,
    args: &Value,
    dir: &Path,
    config_dir: &Path,
    tasks: Option<&dyn WebViewTasks>,
) -> Result<Value, String> {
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
        "yresume_get_page_count" => {
            let id = validate_id(args.get("id").and_then(Value::as_str).unwrap_or(""))?;
            let data = read_resume(dir, &id)?;
            let tasks = tasks.ok_or_else(|| "分页测量需要 yResume 桌面窗口".to_string())?;
            let pages = tasks.page_count(&data)?;
            Ok(json!({ "id": id, "pages": pages }))
        }
        "yresume_export_resume" => {
            let id = validate_id(args.get("id").and_then(Value::as_str).unwrap_or(""))?;
            let format = match args.get("format").and_then(Value::as_str) {
                None | Some("") => "pdf",
                Some("pdf") => "pdf",
                Some("png") => "png",
                Some(other) => return Err(format!("不支持的导出格式：{other}（可选 pdf 或 png）")),
            };
            let data = read_resume(dir, &id)?;
            let tasks = tasks.ok_or_else(|| "导出需要 yResume 桌面窗口".to_string())?;
            let exported = tasks.export_resume(&id, format, &data)?;
            Ok(json!({
              "id": id,
              "format": format,
              "name": exported.name,
              "path": exported.path
            }))
        }
        "yresume_get_schema" => Ok(schema_document()),
        "yresume_get_master_resume" => {
            let id = current_master_id(config_dir)
                .ok_or_else(|| "尚未设置主简历；请用户在首页用星标指定".to_string())?;
            let data = read_resume(dir, &id)?;
            Ok(json!({ "id": id, "data": data }))
        }
        "yresume_set_master_resume" => {
            let id = validate_id(args.get("id").and_then(Value::as_str).unwrap_or(""))?;
            if !resume_path(dir, &id).exists() {
                return Err(format!("简历不存在：{id}"));
            }
            set_master_id(config_dir, &id)?;
            notify(tasks, "master", "set", Some(&id));
            Ok(json!({ "id": id, "masterResumeId": id }))
        }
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
            notify(tasks, "resume", "create", Some(&id));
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
            notify(tasks, "resume", "update", Some(&id));
            Ok(json!({ "id": id, "updated": true, "mtime": mtime_of(&path) }))
        }
        "yresume_delete_resume" => {
            let id = validate_id(args.get("id").and_then(Value::as_str).unwrap_or(""))?;
            fs::remove_file(resume_path(dir, &id)).map_err(|_| format!("简历不存在：{id}"))?;
            notify(tasks, "resume", "delete", Some(&id));
            Ok(json!({ "id": id, "deleted": true }))
        }
        _ => Err(format!("未知工具：{name}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct FixedTasks {
        pages: u32,
    }

    impl WebViewTasks for FixedTasks {
        fn page_count(&self, _data: &Value) -> Result<u32, String> {
            Ok(self.pages)
        }

        fn export_resume(
            &self,
            id: &str,
            format: &str,
            _data: &Value,
        ) -> Result<ExportedResume, String> {
            Ok(ExportedResume {
                name: format!("{id}.{format}"),
                path: format!("/exports/{id}.{format}"),
            })
        }

        fn notify_data_changed(&self, _kind: &str, _action: &str, _id: Option<&str>) {}
    }

    struct RecordingTasks {
        changes: std::cell::RefCell<Vec<(String, String, Option<String>)>>,
    }

    impl WebViewTasks for RecordingTasks {
        fn page_count(&self, _data: &Value) -> Result<u32, String> {
            Ok(1)
        }

        fn export_resume(
            &self,
            id: &str,
            format: &str,
            _data: &Value,
        ) -> Result<ExportedResume, String> {
            Ok(ExportedResume {
                name: format!("{id}.{format}"),
                path: format!("/exports/{id}.{format}"),
            })
        }

        fn notify_data_changed(&self, kind: &str, action: &str, id: Option<&str>) {
            self.changes.borrow_mut().push((
                kind.to_string(),
                action.to_string(),
                id.map(str::to_string),
            ));
        }
    }

    fn temp_dir(prefix: &str) -> PathBuf {
        std::env::temp_dir().join(format!(
            "yresume-mcp-{prefix}-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos()
        ))
    }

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
            url,
            None,
        )
        .unwrap();
        assert_eq!(init["result"]["protocolVersion"], json!(PROTOCOL_VERSION));

        let listed = handle_json_rpc(
            &json!({"jsonrpc":"2.0","id":2,"method":"tools/list"}),
            url,
            url,
            None,
        )
        .unwrap();
        assert_eq!(listed["result"]["tools"].as_array().unwrap().len(), 10);
    }

    #[test]
    fn schema_describes_all_block_kinds() {
        let schema = call_tool(
            "yresume_get_schema",
            &json!({}),
            Path::new("unused"),
            Path::new("unused"),
            None,
        )
        .unwrap();
        assert_eq!(schema["blocks"]["text"]["kind"], json!("text"));
        assert_eq!(schema["blocks"]["entry"]["kind"], json!("entry"));
        assert_eq!(schema["blocks"]["project"]["kind"], json!("project"));
        assert!(schema["resume"]["sections"].is_array());
    }

    #[test]
    fn update_rejects_stale_mtime_unless_omitted() {
        let dir = temp_dir("conflict-test");
        let created = call_tool(
            "yresume_create_resume",
            &json!({"id":"冲突","data":{"name":"冲突"}}),
            &dir,
            &dir,
            None,
        )
        .unwrap();
        let mtime = created["mtime"].as_i64().unwrap();

        let stale = call_tool(
            "yresume_update_resume",
            &json!({"id":"冲突","data":{"name":"冲突","role":"A"},"expectedMtime":1}),
            &dir,
            &dir,
            None,
        );
        assert!(stale.is_err());

        let updated = call_tool(
            "yresume_update_resume",
            &json!({"id":"冲突","data":{"name":"冲突","role":"B"},"expectedMtime":mtime}),
            &dir,
            &dir,
            None,
        )
        .unwrap();
        assert_eq!(updated["updated"], json!(true));
        let read = call_tool(
            "yresume_get_resume",
            &json!({"id":"冲突"}),
            &dir,
            &dir,
            None,
        )
        .unwrap();
        assert_eq!(read["role"], json!("B"));

        let forced = call_tool(
            "yresume_update_resume",
            &json!({"id":"冲突","data":{"name":"冲突","role":"C"}}),
            &dir,
            &dir,
            None,
        )
        .unwrap();
        assert_eq!(forced["updated"], json!(true));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn crud_roundtrip() {
        let dir = temp_dir("test");
        let created = call_tool(
            "yresume_create_resume",
            &json!({"id":"测试","data":{"name":"测试","role":"数据分析师"}}),
            &dir,
            &dir,
            None,
        )
        .unwrap();
        assert_eq!(created["id"], json!("测试"));

        let read = call_tool(
            "yresume_get_resume",
            &json!({"id":"测试"}),
            &dir,
            &dir,
            None,
        )
        .unwrap();
        assert_eq!(read["role"], json!("数据分析师"));

        let updated = call_tool(
            "yresume_update_resume",
            &json!({"id":"测试","data":{"name":"测试","role":"数据开发"}}),
            &dir,
            &dir,
            None,
        )
        .unwrap();
        assert_eq!(updated["updated"], json!(true));

        let listed = call_tool("yresume_list_resumes", &json!({}), &dir, &dir, None).unwrap();
        assert_eq!(listed["totalCount"], json!(1));

        call_tool(
            "yresume_delete_resume",
            &json!({"id":"测试"}),
            &dir,
            &dir,
            None,
        )
        .unwrap();
        assert!(!resume_path(&dir, "测试").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn page_count_tool_requires_counter_and_returns_pages() {
        let dir = temp_dir("page-count-test");
        call_tool(
            "yresume_create_resume",
            &json!({"id":"分页","data":{"name":"分页","role":"前端"}}),
            &dir,
            &dir,
            None,
        )
        .unwrap();

        let without_window = call_tool(
            "yresume_get_page_count",
            &json!({"id":"分页"}),
            &dir,
            &dir,
            None,
        );
        assert!(without_window.is_err());

        let counted = call_tool(
            "yresume_get_page_count",
            &json!({"id":"分页"}),
            &dir,
            &dir,
            Some(&FixedTasks { pages: 2 }),
        )
        .unwrap();
        assert_eq!(counted["id"], json!("分页"));
        assert_eq!(counted["pages"], json!(2));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn export_tool_validates_format_and_uses_renderer() {
        let dir = temp_dir("export-test");
        call_tool(
            "yresume_create_resume",
            &json!({"id":"导出","data":{"name":"导出","role":"前端"}}),
            &dir,
            &dir,
            None,
        )
        .unwrap();

        let without_window = call_tool(
            "yresume_export_resume",
            &json!({"id":"导出"}),
            &dir,
            &dir,
            None,
        );
        assert!(without_window.is_err());

        let tasks = FixedTasks { pages: 1 };
        let pdf = call_tool(
            "yresume_export_resume",
            &json!({"id":"导出"}),
            &dir,
            &dir,
            Some(&tasks),
        )
        .unwrap();
        assert_eq!(pdf["format"], json!("pdf"));
        assert_eq!(pdf["name"], json!("导出.pdf"));
        assert_eq!(pdf["path"], json!("/exports/导出.pdf"));

        let png = call_tool(
            "yresume_export_resume",
            &json!({"id":"导出","format":"png"}),
            &dir,
            &dir,
            Some(&tasks),
        )
        .unwrap();
        assert_eq!(png["format"], json!("png"));
        assert_eq!(png["name"], json!("导出.png"));

        let invalid = call_tool(
            "yresume_export_resume",
            &json!({"id":"导出","format":"docx"}),
            &dir,
            &dir,
            Some(&tasks),
        );
        assert!(invalid.is_err());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn set_master_tool_updates_config_and_preserves_other_fields() {
        let root = temp_dir("set-master-test");
        let resumes = root.join("resumes");
        for id in ["甲", "乙"] {
            call_tool(
                "yresume_create_resume",
                &json!({"id": id, "data":{"name": id}}),
                &resumes,
                &root,
                None,
            )
            .unwrap();
        }
        fs::write(
            root.join("config.json"),
            r#"{"schemaVersion":1,"dataDir":"x","exportDir":"y","masterResumeId":"甲"}"#,
        )
        .unwrap();

        let result = call_tool(
            "yresume_set_master_resume",
            &json!({"id":"乙"}),
            &resumes,
            &root,
            None,
        )
        .unwrap();
        assert_eq!(result["masterResumeId"], json!("乙"));

        let saved: Value =
            serde_json::from_str(&fs::read_to_string(root.join("config.json")).unwrap()).unwrap();
        assert_eq!(saved["masterResumeId"], json!("乙"));
        assert_eq!(saved["dataDir"], json!("x"));
        assert_eq!(saved["exportDir"], json!("y"));

        let missing = call_tool(
            "yresume_set_master_resume",
            &json!({"id":"丙"}),
            &resumes,
            &root,
            None,
        );
        assert!(missing.is_err());

        let read = call_tool(
            "yresume_get_master_resume",
            &json!({}),
            &resumes,
            &root,
            None,
        )
        .unwrap();
        assert_eq!(read["id"], json!("乙"));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn write_tools_notify_data_changes() {
        let dir = temp_dir("notify-test");
        let tasks = RecordingTasks {
            changes: std::cell::RefCell::new(Vec::new()),
        };

        call_tool(
            "yresume_create_resume",
            &json!({"id":"通知","data":{"name":"通知"}}),
            &dir,
            &dir,
            Some(&tasks),
        )
        .unwrap();
        call_tool(
            "yresume_update_resume",
            &json!({"id":"通知","data":{"name":"通知","role":"更新"}}),
            &dir,
            &dir,
            Some(&tasks),
        )
        .unwrap();
        call_tool(
            "yresume_set_master_resume",
            &json!({"id":"通知"}),
            &dir,
            &dir,
            Some(&tasks),
        )
        .unwrap();
        call_tool(
            "yresume_delete_resume",
            &json!({"id":"通知"}),
            &dir,
            &dir,
            Some(&tasks),
        )
        .unwrap();

        let changes = tasks.changes.borrow().clone();
        assert_eq!(
            changes,
            vec![
                ("resume".into(), "create".into(), Some("通知".into())),
                ("resume".into(), "update".into(), Some("通知".into())),
                ("master".into(), "set".into(), Some("通知".into())),
                ("resume".into(), "delete".into(), Some("通知".into())),
            ]
        );
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn master_resume_tool_reads_configured_resume() {
        let root = temp_dir("master-test");
        let resumes = root.join("resumes");
        let created = call_tool(
            "yresume_create_resume",
            &json!({"id":"主简历","data":{"name":"主简历","role":"后端"}}),
            &resumes,
            &root,
            None,
        )
        .unwrap();
        assert_eq!(created["id"], json!("主简历"));

        let missing = call_tool(
            "yresume_get_master_resume",
            &json!({}),
            &resumes,
            &root,
            None,
        );
        assert!(missing.is_err());

        fs::write(
            root.join("config.json"),
            r#"{"schemaVersion":1,"dataDir":"x","masterResumeId":"主简历"}"#,
        )
        .unwrap();
        let found = call_tool(
            "yresume_get_master_resume",
            &json!({}),
            &resumes,
            &root,
            None,
        )
        .unwrap();
        assert_eq!(found["id"], json!("主简历"));
        assert_eq!(found["data"]["role"], json!("后端"));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn config_defaults_off_and_persists_enabled_state() {
        let dir = temp_dir("config-test");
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
            bridge: None,
            app_data_dir: std::env::temp_dir(),
            error: None,
        };
        let mut runtime = runtime;
        shutdown(&mut runtime);

        assert!(!runtime.running.load(Ordering::SeqCst));
        assert!(runtime.config.enabled);
    }
}
