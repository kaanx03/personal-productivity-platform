use std::path::PathBuf;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow, WindowEvent};
use tauri_plugin_sql::{Migration, MigrationKind};

/// The database file, relative to the app's config folder — where `tauri-plugin-sql` keeps
/// it (on Windows, `%APPDATA%\com.aura.desktop`).
const DB_FILE: &str = "aura.db";

/// Schema migrations, in order. Each runs once; the plugin records which have.
///
/// A file that has run a migration cannot be opened by a build that does not know it
/// (sqlx refuses with `VersionMissing`), so an older installer must not be run over a
/// newer record. Development uses its own identifier (`pnpm app`) for that reason.
fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "the record",
            sql: include_str!("../migrations/0001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "the person, the cycle, quitting",
            sql: include_str!("../migrations/0002_personal.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

/// Brings the main window back from the tray.
fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// The folder the database lives in, for Settings to show.
#[tauri::command]
fn data_dir(app: AppHandle) -> Result<String, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    Ok(dir.to_string_lossy().into_owned())
}

/// Copies the database to `backups/aura-<weekday>.db`, so the last seven days are always
/// there to go back to. The web side checkpoints the write-ahead log first, so the file
/// copied is complete. Only the standard library: no new crate for a file copy.
#[tauri::command]
fn backup_db(app: AppHandle) -> Result<String, String> {
    const DAYS: [&str; 7] = ["thu", "fri", "sat", "sun", "mon", "tue", "wed"];
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    let src = dir.join(DB_FILE);
    if !src.exists() {
        return Err("no database yet".into());
    }
    let backups = dir.join("backups");
    std::fs::create_dir_all(&backups).map_err(|e| e.to_string())?;
    // 1 January 1970 was a Thursday; the local day is close enough for a rotating name.
    let days = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_secs()
        / 86_400;
    let target = backups.join(format!("aura-{}.db", DAYS[(days % 7) as usize]));
    std::fs::copy(&src, &target).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().into_owned())
}

/// Leaves for real. The tray's Quit asks the page first (so it can write what is pending)
/// and the page calls this.
#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

// ── Copies you keep yourself ────────────────────────────────────────────

/// Only the main window may move the record around — no other window ever should.
fn main_only(window: &WebviewWindow) -> Result<(), String> {
    if window.label() == "main" {
        Ok(())
    } else {
        Err("not allowed from this window".into())
    }
}

/// Where exported copies go: `Documents\Aura`. Outside the app's own folders, so uninstalling
/// with "Delete the application data" ticked still leaves them, and they can be carried to
/// another computer.
fn exports_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().document_dir().map_err(|e| e.to_string())?.join("Aura"))
}

fn backups_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join("backups"))
}

/// A copy's file name: `aura-` then letters, digits and dashes, then `.db`. Nothing else is
/// ever read or written by name, so no path can be smuggled in through one.
fn is_copy_name(name: &str) -> bool {
    name.len() > 8
        && name.len() <= 64
        && name.starts_with("aura-")
        && name.ends_with(".db")
        && name[5..name.len() - 3]
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
}

fn folder_of(app: &AppHandle, folder: &str) -> Result<PathBuf, String> {
    match folder {
        "backups" => backups_dir(app),
        "exports" => exports_dir(app),
        "data" => app.path().app_config_dir().map_err(|e| e.to_string()),
        _ => Err("unknown folder".into()),
    }
}

/// Opens one of the app's folders in the file manager.
#[tauri::command]
fn open_folder(app: AppHandle, window: WebviewWindow, folder: String) -> Result<(), String> {
    main_only(&window)?;
    let dir = folder_of(&app, &folder)?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    #[cfg(target_os = "windows")]
    let opener = "explorer";
    #[cfg(target_os = "macos")]
    let opener = "open";
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let opener = "xdg-open";
    std::process::Command::new(opener)
        .arg(&dir)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// Copies the record to `Documents\Aura\aura-<day>.db`. The page checkpoints the
/// write-ahead log first, so the file copied is complete. `day` is `YYYY-MM-DD`.
#[tauri::command]
fn export_copy(app: AppHandle, window: WebviewWindow, day: String) -> Result<String, String> {
    main_only(&window)?;
    let valid = day.len() == 10
        && day
            .char_indices()
            .all(|(i, c)| if i == 4 || i == 7 { c == '-' } else { c.is_ascii_digit() });
    if !valid {
        return Err("bad date".into());
    }
    let src = app.path().app_config_dir().map_err(|e| e.to_string())?.join(DB_FILE);
    if !src.exists() {
        return Err("no database yet".into());
    }
    let dir = exports_dir(&app)?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let target = dir.join(format!("aura-{day}.db"));
    std::fs::copy(&src, &target).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().into_owned())
}

#[derive(serde::Serialize)]
struct CopyInfo {
    folder: &'static str,
    name: String,
    /// Milliseconds since 1970, for the page to write as a date.
    modified: u64,
    bytes: u64,
}

/// The copies there are to go back to: the daily backups and the exported ones, newest first.
#[tauri::command]
fn list_copies(app: AppHandle, window: WebviewWindow) -> Result<Vec<CopyInfo>, String> {
    main_only(&window)?;
    let mut out = Vec::new();
    for folder in ["backups", "exports"] {
        let dir = folder_of(&app, folder)?;
        let Ok(entries) = std::fs::read_dir(&dir) else { continue };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            let Ok(meta) = entry.metadata() else { continue };
            if !meta.is_file() || !is_copy_name(&name) {
                continue;
            }
            let modified = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map_or(0, |d| d.as_millis() as u64);
            out.push(CopyInfo { folder, name, modified, bytes: meta.len() });
        }
    }
    out.sort_by(|a, b| b.modified.cmp(&a.modified));
    Ok(out)
}

/// Puts a copy in place of the record. The page has closed the database first. What is
/// replaced is kept as `backups/aura-before-restore.db`, so a restore can itself be undone;
/// the page then restarts the app, which opens the restored file.
#[tauri::command]
fn restore_copy(
    app: AppHandle,
    window: WebviewWindow,
    folder: String,
    name: String,
) -> Result<(), String> {
    main_only(&window)?;
    if !is_copy_name(&name) {
        return Err("not a copy".into());
    }
    let from = folder_of(&app, &folder)?.join(&name);
    if folder == "data" || !from.is_file() {
        return Err("no such copy".into());
    }
    // Read before anything is overwritten: the copy chosen may be the before-restore file.
    let bytes = std::fs::read(&from).map_err(|e| e.to_string())?;
    if !bytes.starts_with(b"SQLite format 3\0") {
        return Err("not an Aura database".into());
    }
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    let db = dir.join(DB_FILE);
    let keep = backups_dir(&app)?;
    std::fs::create_dir_all(&keep).map_err(|e| e.to_string())?;
    if db.exists() {
        std::fs::copy(&db, keep.join("aura-before-restore.db")).map_err(|e| e.to_string())?;
    }
    for side in ["aura.db-wal", "aura.db-shm"] {
        let _ = std::fs::remove_file(dir.join(side));
    }
    std::fs::write(&db, &bytes).map_err(|e| e.to_string())?;
    Ok(())
}

/// Starts the app again — after a restore, so the restored record is the one opened.
#[tauri::command]
fn restart_app(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    main_only(&window)?;
    app.restart();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // First, so a second launch never gets as far as opening the database. Opening Aura
        // from the Start menu while it sits in the tray used to start a second copy: two
        // writers on one file, two timers crediting one session, every reminder twice. Now
        // the second launch just brings the first one's window back.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(&format!("sqlite:{DB_FILE}"), migrations())
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            data_dir,
            backup_db,
            quit,
            open_folder,
            export_copy,
            list_copies,
            restore_copy,
            restart_app
        ])
        .setup(|app| {
            let open = MenuItem::with_id(app, "open", "Open Aura", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &sep, &quit])?;

            let mut tray = TrayIconBuilder::with_id("aura")
                .tooltip("Aura")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "open" => show_main(app),
                    "quit" => {
                        // The page writes what is pending, then calls `quit`. If it cannot
                        // answer, leave anyway after a moment.
                        let _ = app.emit("aura:tray", "quit");
                        let handle = app.clone();
                        std::thread::spawn(move || {
                            std::thread::sleep(Duration::from_millis(1500));
                            handle.exit(0);
                        });
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        // reminders keep working. Quit is in the tray menu.
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
