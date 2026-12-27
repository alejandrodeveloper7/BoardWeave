#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! BoardWeave native side: only what the webview cannot do (files, window, portable data folder).

use std::fs::{File, OpenOptions};
use std::path::{Component, Path, PathBuf};
use std::sync::OnceLock;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

const APP: &str = "BoardWeave";
static DATA_DIR: OnceLock<PathBuf> = OnceLock::new();
static INSTANCE_LOCK: OnceLock<File> = OnceLock::new();

fn err(path: &Path, e: std::io::Error) -> String { format!("{}: {}", path.display(), e) }

/// Path of a file of the data folder. Names cannot leave it.
fn in_data(name: &str) -> Result<PathBuf, String> {
    let rel = Path::new(name);
    if name.is_empty() || !rel.components().all(|c| matches!(c, Component::Normal(_))) { return Err(format!("{name}: not a data file")); }
    Ok(DATA_DIR.get().ok_or("no data folder")?.join(rel))
}

/// Write through a temp file, so a crash never leaves half a file.
fn write_safely(p: &Path, text: &str) -> Result<(), String> {
    let mut tmp = p.as_os_str().to_owned();
    tmp.push(".tmp");
    let tmp = PathBuf::from(tmp);
    let done = (|| {
        let mut f = File::create(&tmp)?;
        std::io::Write::write_all(&mut f, text.as_bytes())?;
        f.sync_all()?;
        drop(f);
        std::fs::rename(&tmp, p)
    })();
    done.map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        err(p, e)
    })
}

/// Text of a data file, or null when it does not exist. Bytes that are not UTF-8 are replaced, never an error.
#[tauri::command(async)]
fn read_data(name: String) -> Result<Option<String>, String> {
    let p = in_data(&name)?;
    match std::fs::read(&p) {
        Ok(b) => Ok(Some(String::from_utf8_lossy(&b).into_owned())),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(err(&p, e)),
    }
}

#[tauri::command(async)]
fn write_data(name: String, text: String) -> Result<(), String> {
    let p = in_data(&name)?;
    if let Some(d) = p.parent() { std::fs::create_dir_all(d).map_err(|e| err(d, e))?; }
    write_safely(&p, &text)
}

/// Names of the files in a folder of the data folder. A missing folder is empty.
#[tauri::command(async)]
fn list_data(folder: String) -> Result<Vec<String>, String> {
    Ok(std::fs::read_dir(in_data(&folder)?).map(|d| {
        d.flatten().filter(|e| e.path().is_file()).map(|e| e.file_name().to_string_lossy().into_owned()).collect()
    }).unwrap_or_default())
}

#[tauri::command(async)]
fn remove_data(name: String) -> Result<(), String> {
    let p = in_data(&name)?;
    std::fs::remove_file(&p).map_err(|e| err(&p, e))
}

/// A copy the user chose in a dialog.
#[tauri::command(async)]
fn read_copy(path: String) -> Result<String, String> {
    let p = Path::new(&path);
    std::fs::read(p).map(|b| String::from_utf8_lossy(&b).into_owned()).map_err(|e| err(p, e))
}
#[tauri::command(async)]
fn write_copy(path: String, text: String) -> Result<(), String> { write_safely(Path::new(&path), &text) }

/// "BoardWeave_data" next to the exe when writable (portable), else %APPDATA%.
fn resolve_data_dir() -> PathBuf {
    let portable = || {
        let dir = std::env::current_exe().ok()?.parent()?.join(format!("{APP}_data"));
        std::fs::create_dir_all(&dir).ok()?;
        let probe = dir.join(".write_test");
        std::fs::write(&probe, b"ok").ok()?;
        let _ = std::fs::remove_file(probe);
        Some(dir)
    };
    portable().unwrap_or_else(|| {
        let d = std::env::var("APPDATA").map(PathBuf::from).unwrap_or_else(|_| std::env::temp_dir()).join(APP);
        let _ = std::fs::create_dir_all(&d);
        d
    })
}

/// One window per data folder, so two copies never overwrite each other. A second launch asks the first to show itself.
fn single_instance(dir: &Path) -> bool {
    let mut o = OpenOptions::new();
    o.write(true).create(true).truncate(false);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        o.share_mode(0);
    }
    match o.open(dir.join("instance.lock")) {
        Ok(f) => { let _ = INSTANCE_LOCK.set(f); true }
        Err(_) => { let _ = std::fs::write(dir.join("show.request"), b"1"); false }
    }
}

fn answer_show_requests(app: AppHandle, dir: PathBuf) {
    std::thread::spawn(move || loop {
        std::thread::sleep(std::time::Duration::from_millis(500));
        if std::fs::remove_file(dir.join("show.request")).is_ok() {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }
    });
}

fn main() {
    let dir = resolve_data_dir();
    if !single_instance(&dir) { return; }
    let _ = std::fs::remove_file(dir.join("show.request"));
    let _ = DATA_DIR.set(dir.clone());
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![read_data, write_data, list_data, remove_data, read_copy, write_copy])
        .setup(move |app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title(APP)
                .inner_size(1440.0, 880.0)
                .min_inner_size(820.0, 540.0)
                .data_directory(dir.join("webview"))
                .build()?;
            answer_show_requests(app.handle().clone(), dir);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running BoardWeave");
}
