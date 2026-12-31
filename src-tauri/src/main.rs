#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::{json, Value};
use std::{
    fs,
    io::Read,
    path::PathBuf,
    sync::Mutex,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_notification::NotificationExt;

/// O fim da contagem atual. Vive aqui, e não na janela, para tocar mesmo com ela escondida.
#[derive(Default)]
struct Alarm(Mutex<Option<Deadline>>);
struct Deadline {
    at: u64,
    title: String,
    body: String,
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

fn send(app: &AppHandle, title: &str, body: &str) {
    if let Err(e) = app.notification().builder().title(title).body(body).show() {
        eprintln!("notificação falhou: {e}");
    }
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

#[tauri::command]
fn load_state(app: AppHandle) -> Result<Option<Value>, String> {
    let dir = data_dir(&app)?;
    let (main, bak) = (dir.join("dados.json"), dir.join("dados.bak.json"));
    // As versões de teste chamavam-se Estante e guardavam noutra pasta: na primeira vez, traz os dados.
    let old = dir.with_file_name("pt.estante.estudo").join("dados.json");
    if !main.exists() && !bak.exists() && old.exists() {
        fs::copy(&old, &main).map_err(|e| e.to_string())?;
    }
    if !main.exists() && !bak.exists() {
        return Ok(None);
    }
    let read = |p: &PathBuf| fs::read(p).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok());
    if let Some(v) = read(&main) {
        let _ = fs::copy(&main, &bak);
        return Ok(Some(v));
    }
    // Ficheiro principal estragado: guarda-o à parte e usa a cópia.
    let _ = fs::rename(&main, dir.join(format!("dados.estragado-{}.json", now_ms())));
    read(&bak).map(Some).ok_or_else(|| "Não consegui ler os teus dados.".into())
}

#[tauri::command]
fn save_state(app: AppHandle, state: Value) -> Result<(), String> {
    let dir = data_dir(&app)?;
    let tmp = dir.join("dados.tmp");
    let bytes = serde_json::to_vec(&state).map_err(|e| e.to_string())?;
    {
        use std::io::Write;
        let mut f = fs::File::create(&tmp).map_err(|e| e.to_string())?;
        f.write_all(&bytes).and_then(|_| f.sync_all()).map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp, dir.join("dados.json")).map_err(|e| e.to_string())
}

#[tauri::command]
fn arm(alarm: State<Alarm>, at: u64, title: String, body: String) {
    *alarm.0.lock().unwrap() = Some(Deadline { at, title, body });
}

#[tauri::command]
fn disarm(alarm: State<Alarm>) {
    *alarm.0.lock().unwrap() = None;
}

#[tauri::command]
fn notify(app: AppHandle, title: String, body: String) {
    send(&app, &title, &body);
}

#[tauri::command]
fn set_tray(app: AppHandle, text: String) {
    if let Some(t) = app.tray_by_id("tray") {
        let _ = t.set_tooltip(Some(text));
    }
}

#[tauri::command]
fn show_window(app: AppHandle) {
    show_main(&app);
}

#[tauri::command]
fn toggle_mini(app: AppHandle, show: Option<bool>) -> bool {
    let Some(w) = app.get_webview_window("mini") else { return false };
    let on = show.unwrap_or(!w.is_visible().unwrap_or(false));
    let _ = if on { w.show() } else { w.hide() };
    on
}

/// Descarrega um calendário iCal. Só https.
#[tauri::command(async)]
fn fetch_ics(url: String) -> Result<String, String> {
    let url = url.trim().replacen("webcal://", "https://", 1);
    if !url.starts_with("https://") {
        return Err("A ligação tem de começar por https:// ou webcal://".into());
    }
    let tls = native_tls::TlsConnector::new().map_err(|e| e.to_string())?;
    let agent = ureq::AgentBuilder::new()
        .tls_connector(std::sync::Arc::new(tls))
        .https_only(true)
        .timeout(Duration::from_secs(25))
        .build();
    let res = agent.get(&url).call().map_err(|e| match e {
        ureq::Error::Status(c, _) => format!("O calendário respondeu com o erro {c}."),
        _ => "Não consegui chegar ao calendário. Vê a ligação à internet.".to_string(),
    })?;
    let mut buf = Vec::new();
    res.into_reader().take(10_000_000).read_to_end(&mut buf).map_err(|e| e.to_string())?;
    let text = String::from_utf8_lossy(&buf).into_owned();
    if !text.contains("BEGIN:VCALENDAR") {
        return Err("Essa ligação não é um calendário iCal (.ics).".into());
    }
    Ok(text)
}

#[tauri::command]
fn export_file(app: AppHandle, name: String, contents: String) -> Result<String, String> {
    if name.contains(['/', '\\', ':']) {
        return Err("Nome inválido".into());
    }
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join(name);
    fs::write(&path, contents).map_err(|e| e.to_string())?;
    Ok(path.display().to_string())
}

#[tauri::command]
fn autostart(app: AppHandle, on: Option<bool>) -> Result<bool, String> {
    let m = app.autolaunch();
    match on {
        Some(true) => m.enable().map_err(|e| e.to_string())?,
        Some(false) if m.is_enabled().unwrap_or(false) => m.disable().map_err(|e| e.to_string())?,
        _ => {}
    }
    m.is_enabled().map_err(|e| e.to_string())
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

fn clock(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last = now_ms();
        loop {
            std::thread::sleep(Duration::from_millis(400));
            let now = now_ms();
            // Salto grande no relógio: o PC esteve suspenso. A janela desconta esse tempo.
            if now.saturating_sub(last) > 30_000 {
                *app.state::<Alarm>().0.lock().unwrap() = None;
                let _ = app.emit("slept", json!({ "from": last, "to": now }));
            }
            last = now;
            let due = {
                let state = app.state::<Alarm>();
                let mut a = state.0.lock().unwrap();
                if a.as_ref().is_some_and(|d| now >= d.at) { a.take() } else { None }
            };
            if let Some(d) = due {
                if !d.title.is_empty() {
                    send(&app, &d.title, &d.body);
                }
                let _ = app.emit("fire", d.at);
            }
        }
    });
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show_main(app)))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--escondido"]),
        ))
        .manage(Alarm::default())
        .invoke_handler(tauri::generate_handler![
            load_state, save_state, arm, disarm, notify, set_tray, show_window, toggle_mini, fetch_ics,
            export_file, autostart, quit
        ])
        .setup(|app| {
            let h = app.handle();
            let item = |id: &str, t: &str| MenuItem::with_id(h, id, t, true, None::<&str>);
            let menu = Menu::with_items(
                h,
                &[
                    &item("open", "Abrir o Timer")?,
                    &item("toggle", "Começar / pausar")?,
                    &item("mini", "Mostrar / esconder mini relógio")?,
                    &PredefinedMenuItem::separator(h)?,
                    &item("quit", "Sair")?,
                ],
            )?;
            TrayIconBuilder::with_id("tray")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Timer")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, e| match e.id.as_ref() {
                    "open" => show_main(app),
                    "toggle" => {
                        let _ = app.emit("cmd", "toggle");
                    }
                    "mini" => {
                        toggle_mini(app.clone(), None);
                    }
                    "quit" => {
                        // A janela grava a contagem e chama `quit`; se não responder, sai na mesma.
                        let _ = app.emit("cmd", "quit");
                        let app = app.clone();
                        std::thread::spawn(move || {
                            std::thread::sleep(Duration::from_millis(1500));
                            app.exit(0);
                        });
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, e| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                        show_main(tray.app_handle());
                    }
                })
                .build(app)?;
            if !std::env::args().any(|a| a == "--escondido") {
                show_main(h);
            }
            clock(h.clone());
            Ok(())
        })
        .on_window_event(|w, e| {
            if let WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                let _ = w.hide();
                if w.label() == "main" {
                    let _ = w.app_handle().emit("cmd", "hidden");
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Timer");
}
