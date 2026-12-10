//! Unix only: SIGTERM and SIGHUP run the same flush as Quit before the app exits, so a `kill`, a systemd
//! stop or a closing terminal does not drop unsaved text. Windows and macOS get the system's own exit
//! request through `Shell::exit_request` instead. SIGKILL and a crash cannot be caught.

use crate::shell::Shell;
use signal_hook::consts::{SIGHUP, SIGTERM};
use signal_hook::iterator::Signals;
use std::sync::Arc;

/// Starts a thread that quits the shell on each SIGTERM or SIGHUP. A quit that cannot finish (a save
/// failed, or no window answered) leaves the app up with its Save failed dialog, and the next signal tries
/// again.
pub fn install(shell: Arc<Shell>) -> std::io::Result<()> {
    let mut signals = Signals::new([SIGTERM, SIGHUP])?;
    std::thread::Builder::new()
        .name("lazuli-signals".into())
        .spawn(move || {
            for _ in signals.forever() {
                shell.quit();
            }
        })?;
    Ok(())
}
