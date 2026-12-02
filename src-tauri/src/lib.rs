use std::path::PathBuf;
use std::sync::Mutex;

use tauri::Manager;
use tauri_plugin_fs::FsExt;
use tauri_plugin_opener::OpenerExt;

mod mcp;

use mcp::McpRuntime;

#[derive(Default)]
struct DataDirectories(Mutex<Vec<PathBuf>>);

fn canonical_directory(directory: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(directory);
    if !path.is_absolute() {
        return Err("数据目录必须是绝对路径".into());
    }
    std::fs::create_dir_all(&path).map_err(|error| error.to_string())?;
    std::fs::canonicalize(&path).map_err(|error| error.to_string())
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
            mcp::mcp_set_port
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
            {
                let directory = app_data_dir.join("yResume");
                let directory = canonical_directory(&directory.to_string_lossy())?;
                app.fs_scope()
                    .allow_directory(&directory, true)
                    .map_err(|error| error.to_string())?;
                app.state::<DataDirectories>()
                    .0
                    .lock()
                    .unwrap()
                    .push(directory);
            }
            app.manage(mcp::initialize(app_data_dir));

            if let Some(window) = app.get_webview_window("main") {
                let icon = tauri::image::Image::from_bytes(include_bytes!("../icons/icon.png"))?;
                window.set_icon(icon)?;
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
