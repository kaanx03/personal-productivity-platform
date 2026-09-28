use std::time::{Duration, SystemTime, UNIX_EPOCH};

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, WindowEvent};
use tauri_plugin_sql::{Migration, MigrationKind};

/// The database file, relative to the app's config folder — where `tauri-plugin-sql` keeps
/// it (on Windows, `%APPDATA%\com.aura.desktop`).
const DB_FILE: &str = "aura.db";

/// Schema migrations, in order. Each runs once; the plugin records which have.
fn migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "the record",
        sql: include_str!("../migrations/0001_init.sql"),
        kind: MigrationKind::Up,
    }]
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(&format!("sqlite:{DB_FILE}"), migrations())
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![data_dir, backup_db, quit])
        .setup(|app| {
            let open = MenuItem::with_id(app, "open", "Open Aura", true, None::<&str>)?;
            let habits = MenuItem::with_id(app, "widget:habits", "Habits", true, None::<&str>)?;
            let focus = MenuItem::with_id(app, "widget:focus", "Focus timer", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &widgets, &sep, &quit])?;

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
                    id => {
                        let _ = app.emit("aura:tray", id);
                    }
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
        // reminders and the desktop widgets keep working. Quit is in the tray menu.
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
