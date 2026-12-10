//! Atomic file writes: temp file beside the target, fsync, rename over it, then fsync the folder.

use crate::CoreError;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

/// Every temp file this module makes starts with this, so leftovers can be told from anyone else's files.
pub const TEMP_PREFIX: &str = ".lazuli-write-";
/// Every temp file this module makes ends with this.
pub const TEMP_SUFFIX: &str = ".tmp";

/// Writes `bytes` to `path` so a reader (or a crash) sees either the old bytes or the new bytes, never a mix.
///
/// The temp file sits in the target's folder so the rename stays on one file system. An existing target
/// keeps its permissions. On any failure the target is untouched and the temp file is removed.
pub fn write(path: &Path, bytes: &[u8]) -> Result<(), CoreError> {
    let dir = match path.parent() {
        Some(parent) if !parent.as_os_str().is_empty() => parent,
        _ => Path::new("."),
    };
    let mut builder = tempfile::Builder::new();
    builder.prefix(TEMP_PREFIX).suffix(TEMP_SUFFIX);
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        // The temp file would otherwise be 0600. The process umask still applies to this mode.
        builder.permissions(fs::Permissions::from_mode(0o666));
    }
    let mut temp = builder.tempfile_in(dir)?;
    temp.write_all(bytes)?;
    if let Ok(existing) = fs::metadata(path) {
        if existing.is_file() {
            temp.as_file().set_permissions(existing.permissions())?;
        }
    }
    temp.as_file().sync_all()?;
    temp.persist(path).map_err(|e| e.error)?;
    sync_dir(dir)?;
    Ok(())
}

/// Removes temp files left by this module's own writes anywhere under `root`, and returns their paths.
///
/// A file counts as left by this module when its name has the shape this module gives its temp files, so
/// only files named like [`TEMP_PREFIX`]`…`[`TEMP_SUFFIX`] go. Symlinks are not followed.
pub fn remove_leftovers(root: &Path) -> Result<Vec<PathBuf>, CoreError> {
    let mut removed = Vec::new();
    let mut pending = vec![root.to_path_buf()];
    while let Some(dir) = pending.pop() {
        let entries = match fs::read_dir(&dir) {
            Ok(entries) => entries,
            Err(err) if dir == root => return Err(err.into()),
            Err(_) => continue,
        };
        for entry in entries.flatten() {
            let Ok(kind) = entry.file_type() else {
                continue;
            };
            let path = entry.path();
            if kind.is_dir() {
                pending.push(path);
            } else if kind.is_file()
                && is_temp_name(&entry.file_name().to_string_lossy())
                && fs::remove_file(&path).is_ok()
            {
                removed.push(path);
            }
        }
    }
    Ok(removed)
}

pub(crate) fn is_temp_name(name: &str) -> bool {
    name.len() > TEMP_PREFIX.len() + TEMP_SUFFIX.len()
        && name.starts_with(TEMP_PREFIX)
        && name.ends_with(TEMP_SUFFIX)
}

#[cfg(unix)]
pub(crate) fn sync_dir(dir: &Path) -> Result<(), CoreError> {
    fs::File::open(dir)?.sync_all()?;
    Ok(())
}

/// Windows can't open a folder to sync it; the rename is durable there once the file is.
#[cfg(not(unix))]
pub(crate) fn sync_dir(_dir: &Path) -> Result<(), CoreError> {
    Ok(())
}
