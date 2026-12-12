//! Unix only: SIGTERM and SIGHUP run the same flush as Quit before the app exits, so a `kill`, a systemd
//! stop or a closing terminal does not drop unsaved text. Windows and macOS get the system's own exit
//! request through `Shell::exit_request` instead. SIGKILL and a crash cannot be caught.
//!
//! A closing terminal sends SIGHUP to the webview's processes as well, and a dead page cannot save. So
//! SIGHUP is blocked before they start, which they inherit, and one thread waits for it.

use crate::shell::Shell;
use nix::sys::signal::{SigSet, Signal};
use signal_hook::consts::SIGTERM;
use signal_hook::iterator::Signals;
use std::sync::Arc;

fn hangup() -> SigSet {
    let mut set = SigSet::empty();
    set.add(Signal::SIGHUP);
    set
}

/// Blocks SIGHUP in the calling thread and in every thread and process it starts. Call it first in
/// `run`, before anything spawns.
pub fn block_hangup() {
    if let Err(err) = hangup().thread_block() {
        eprintln!("could not block SIGHUP: {err}");
    }
}

/// Starts the threads that quit the shell on each SIGTERM or SIGHUP. A quit that cannot finish (a save
/// failed, or no window answered) leaves the app up with its Save failed dialog, and the next signal tries
/// again.
pub fn install(shell: Arc<Shell>) -> std::io::Result<()> {
    let mut signals = Signals::new([SIGTERM])?;
    let on_term = Arc::clone(&shell);
    std::thread::Builder::new()
        .name("lazuli-sigterm".into())
        .spawn(move || {
            for _ in signals.forever() {
                on_term.quit();
            }
        })?;
    std::thread::Builder::new()
        .name("lazuli-sighup".into())
        .spawn(move || {
            while hangup().wait().is_ok() {
                shell.quit();
            }
        })?;
    Ok(())
}
