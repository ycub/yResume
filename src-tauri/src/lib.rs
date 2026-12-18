use std::path::{Path, PathBuf};
use std::sync::Mutex;

use tauri::Manager;
use tauri_plugin_fs::FsExt;
use tauri_plugin_opener::OpenerExt;

mod mcp;

use mcp::McpRuntime;

#[derive(Default)]
struct DataDirectories(Mutex<Vec<PathBuf>>);

/// 无边框窗口在 Win11 会被 DWM 画上圆角和 1px 描边：始终去掉描边，最大化时取消圆角。
/// 用原始 Win32 查询窗口状态，避免在窗口事件回调里回派 Tauri 造成死锁。
#[cfg(target_os = "windows")]
fn apply_window_frame(hwnd_raw: usize) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::Graphics::Dwm::{
        DWMWA_BORDER_COLOR, DWMWA_COLOR_NONE, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND,
        DWMWCP_ROUND, DwmSetWindowAttribute,
    };
    use windows::Win32::UI::WindowsAndMessaging::IsZoomed;

    let hwnd = HWND(hwnd_raw as *mut core::ffi::c_void);
    unsafe {
        let corner = if IsZoomed(hwnd).as_bool() {
            DWMWCP_DONOTROUND
        } else {
            DWMWCP_ROUND
        };
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            &corner as *const _ as *const core::ffi::c_void,
            std::mem::size_of_val(&corner) as u32,
        );
        let border = DWMWA_COLOR_NONE;
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_BORDER_COLOR,
            &border as *const _ as *const core::ffi::c_void,
            std::mem::size_of_val(&border) as u32,
        );
    }
}

fn canonical_directory(directory: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(directory);
    if !path.is_absolute() {
        return Err("数据目录必须是绝对路径".into());
    }
    std::fs::create_dir_all(&path).map_err(|error| error.to_string())?;
    std::fs::canonicalize(&path).map_err(|error| error.to_string())
}

/// 旧版把数据放在 %APPDATA%\<identifier> 与 %LOCALAPPDATA%\<identifier>；
/// 新版由 appDirectoriesOverride 统一放到 %APPDATA%\ycub\yResume。
/// 启动时把旧目录里的配置、MCP 设置、简历和日志搬过来，然后删掉旧目录。
fn migrate_legacy_app_dir(app_data_dir: &Path) {
    const LEGACY_ID: &str = "com.yresume.desktop";
    let roaming = std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .or_else(|| app_data_dir.ancestors().nth(2).map(Path::to_path_buf));
    let Some(roaming) = roaming else { return };
    let legacy = roaming.join(LEGACY_ID);

    let move_file = |from: &Path, to: &Path| {
        if !from.is_file() || to.exists() {
            return;
        }
        if let Some(dir) = to.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let _ = std::fs::rename(from, to).or_else(|_| {
            std::fs::copy(from, to)
                .and_then(|_| std::fs::remove_file(from))
                .map(|_| ())
        });
    };

    // 新配置可能已由前端写过默认值：保留非空字段，其余从旧配置补齐
    let new_config_path = app_data_dir.join("config.json");
    let legacy_config_path = legacy.join("config.json");
    if let Ok(legacy_text) = std::fs::read_to_string(&legacy_config_path) {
        if let Ok(legacy_value) = serde_json::from_str::<serde_json::Value>(&legacy_text) {
            let mut merged = std::fs::read_to_string(&new_config_path)
                .ok()
                .and_then(|text| serde_json::from_str::<serde_json::Value>(&text).ok())
                .unwrap_or_else(|| serde_json::json!({}));
            for key in ["exportDir", "masterResumeId", "dataMigrated"] {
                let empty = merged
                    .get(key)
                    .map(|v| v.is_null() || v.as_str().is_some_and(str::is_empty))
                    .unwrap_or(true);
                if empty {
                    if let Some(value) = legacy_value.get(key) {
                        merged[key] = value.clone();
                    }
                }
            }
            merged["schemaVersion"] = serde_json::json!(1);
            merged["dataDir"] =
                serde_json::Value::String(app_data_dir.to_string_lossy().into_owned());
            if let Ok(text) = serde_json::to_string_pretty(&merged) {
                let _ = std::fs::create_dir_all(app_data_dir);
                let _ = std::fs::write(&new_config_path, text);
            }
            let _ = std::fs::remove_file(&legacy_config_path);
        }
    }

    move_file(
        &legacy.join("mcp-config.json"),
        &app_data_dir.join("mcp-config.json"),
    );

    // 旧布局的简历在 <identifier>/yResume/resumes/
    for dir in [
        legacy.join("yResume").join("resumes"),
        legacy.join("resumes"),
    ] {
        if let Ok(entries) = std::fs::read_dir(&dir) {
            let target = app_data_dir.join("resumes");
            for entry in entries.flatten() {
                move_file(&entry.path(), &target.join(entry.file_name()));
            }
        }
    }

    // 日志与 WebView 缓存在 LocalAppData 下，搬走日志后整个旧目录删除
    if let Some(local) = std::env::var_os("LOCALAPPDATA") {
        let legacy_local = PathBuf::from(local).join(LEGACY_ID);
        if let Ok(entries) = std::fs::read_dir(legacy_local.join("logs")) {
            let target = app_data_dir.join("logs");
            for entry in entries.flatten() {
                move_file(&entry.path(), &target.join(entry.file_name()));
            }
        }
        let _ = std::fs::remove_dir_all(&legacy_local);
    }

    let _ = std::fs::remove_dir_all(&legacy);
}

#[tauri::command]
fn allow_data_directory(
    app: tauri::AppHandle,
    state: tauri::State<'_, DataDirectories>,
    directory: String,
) -> Result<String, String> {
    let path = canonical_directory(&directory)?;
    app.fs_scope()
        .allow_directory(&path, true)
        .map_err(|error| error.to_string())?;
    let mut allowed = state.0.lock().unwrap();
    if !allowed.contains(&path) {
        allowed.push(path.clone());
    }
    Ok(path.to_string_lossy().into_owned())
}
#[tauri::command]
fn reveal_data_directory(
    app: tauri::AppHandle,
    state: tauri::State<'_, DataDirectories>,
    directory: String,
) -> Result<(), String> {
    let path = canonical_directory(&directory)?;
    let allowed = state.0.lock().unwrap();
    if !allowed.contains(&path) {
        return Err("该目录尚未授权".into());
    }
    app.opener()
        .open_path(path.to_string_lossy().into_owned(), None::<&str>)
        .map_err(|error| error.to_string())
}

pub fn run() {
    let builder = tauri::Builder::default().manage(DataDirectories::default());

    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.set_focus();
        }
    }));

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            allow_data_directory,
            reveal_data_directory,
            mcp::mcp_status,
            mcp::mcp_set_enabled,
            mcp::mcp_set_port,
            mcp::mcp_render_task_reply
        ])
        .setup(|app| {
            let level = if cfg!(debug_assertions) {
                log::LevelFilter::Debug
            } else {
                log::LevelFilter::Info
            };
            app.handle().plugin(
                tauri_plugin_log::Builder::default()
                    .level(level)
                    .max_file_size(1_000_000)
                    .rotation_strategy(tauri_plugin_log::RotationStrategy::KeepSome(3))
                    .build(),
            )?;
            if cfg!(debug_assertions) {
                log::info!("yResume 启动（调试模式）");
            }

            let app_data_dir = app
                .path()
                .app_data_dir()
                .map_err(|error| error.to_string())?;
            // 应用目录已由 appDirectoriesOverride 指到 %APPDATA%\ycub\yResume；
            // 这里只负责把旧标识符目录里的数据搬过来，并把旧目录删掉
            migrate_legacy_app_dir(&app_data_dir);
            {
                let directory = canonical_directory(&app_data_dir.to_string_lossy())?;
                app.fs_scope()
                    .allow_directory(&directory, true)
                    .map_err(|error| error.to_string())?;
                app.state::<DataDirectories>()
                    .0
                    .lock()
                    .unwrap()
                    .push(directory);
            }
            app.manage(mcp::initialize(app.handle().clone(), app_data_dir));

            if let Some(window) = app.get_webview_window("main") {
                let icon = tauri::image::Image::from_bytes(include_bytes!("../icons/icon.png"))?;
                window.set_icon(icon)?;
                #[cfg(target_os = "windows")]
                if let Ok(hwnd) = window.hwnd() {
                    let raw = hwnd.0 as usize;
                    apply_window_frame(raw);
                    window.on_window_event(move |event| {
                        if matches!(event, tauri::WindowEvent::Resized(_)) {
                            apply_window_frame(raw);
                        }
                    });
                }
            }

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                if let Some(state) = app.try_state::<Mutex<McpRuntime>>() {
                    if let Ok(mut runtime) = state.lock() {
                        mcp::shutdown(&mut runtime);
                    }
                }
            }
        });
}
