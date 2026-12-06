//! Cloudy Clip native side. `lib.rs` only wires modules; each module lives in its own folder.

mod automask;
mod error;
mod export;
mod fonts;
mod mcp;
mod media;
mod sound;
mod storage;
mod subtitle;
mod tint;
mod webview;
mod workspace;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    webview::prepare();
    let result = tauri::Builder::default()
        .on_permission_request(sound::permission_request)
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            storage::setup(app);
            media::setup(app);
            automask::setup(app);
            export::setup(app);
            sound::setup(app);
            mcp::setup(app);
            webview::setup(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            automask::commands::automask_device_info,
            automask::commands::automask_frame,
            automask::commands::automask_set_device,
            automask::commands::automask_outlines,
            automask::cache::automask_clear,
            automask::mattes::automask_make_matte,
            automask::mattes::automask_make_still,
            automask::mattes::automask_refine_frame,
            automask::cache::automask_storage,
            automask::segments::automask_cancel,
            automask::segments::automask_raw_frame,
            automask::segments::automask_scores,
            automask::segments::automask_track,
            export::commands::export_begin,
            export::commands::export_cancel,
            export::commands::export_capabilities,
            export::commands::export_finish,
            export::commands::export_free_space,
            export::commands::export_unique_path,
            fonts::commands::fonts_system_list,
            media::commands::media_denoise,
            media::commands::media_drop_denoised,
            media::commands::media_prepare_master,
            media::commands::media_prepare_reversed,
            media::commands::media_register,
            media::commands::media_server_url,
            media::commands::media_stat,
            media::disks::media_list_disks,
            media::facts::media_file_facts,
            media::levels::media_levels_clip,
            media::peaks::media_peaks,
            mcp::commands::mcp_register_tools,
            mcp::commands::mcp_respond,
            mcp::commands::mcp_status,
            sound::commands::sound_analyze_begin,
            sound::commands::sound_analyze_cancel,
            sound::commands::sound_analyze_finish,
            sound::commands::sound_beats,
            sound::commands::sound_beats_cancel,
            sound::commands::sound_loudness_begin,
            sound::commands::sound_loudness_cancel,
            sound::commands::sound_loudness_finish,
            sound::commands::sound_measure_floor,
            sound::commands::sound_record_begin,
            sound::commands::sound_record_write,
            sound::commands::sound_silences_begin,
            sound::commands::sound_silences_cancel,
            sound::commands::sound_silences_finish,
            storage::commands::storage_clear,
            storage::commands::storage_clear_previous,
            storage::commands::storage_forget_previous,
            storage::commands::storage_get,
            storage::commands::storage_set_folder,
            subtitle::subtitle_read_text,
            subtitle::subtitle_write_text,
            tint::tint_read_lut,
            workspace::commands::workspace_exists,
            workspace::commands::workspace_read,
            workspace::commands::workspace_recents_read,
            workspace::commands::workspace_recents_write,
            workspace::commands::workspace_rename,
            workspace::commands::workspace_unique_path,
            workspace::commands::workspace_write,
        ])
        .build(tauri::generate_context!());

    let app = match result {
        Ok(app) => app,
        Err(error) => {
            eprintln!("error while running Cloudy Clip: {error}");
            std::process::exit(1);
        }
    };
    app.run(|app, event| {
        // The process ends right after this, dropping nothing, so FFmpeg is stopped here.
        if matches!(event, tauri::RunEvent::Exit) {
            // Capped, so quitting can never hang on a stuck FFmpeg.
            let _ = tauri::async_runtime::block_on(tokio::time::timeout(
                std::time::Duration::from_secs(5),
                // Together: automask alone can take 3 s, which mustn't eat the others' time.
                async {
                    tokio::join!(
                        automask::stop(app),
                        export::stop(app),
                        sound::stop(app),
                        media::stop(app),
                    );
                },
            ));
        }
    });
}
