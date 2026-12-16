//! Automatic snapshots: the exact bytes of a version of a Document that Lazuli is about to lose.
//!
//! A snapshot is `.lazuli/snapshots/<id>/<UTC time>.md`, listed in that folder's `snapshots.json`. The 20
//! newest automatic ones are kept per Item; any other file in the folder, and any snapshot with a `title`,
//! is never deleted. A snapshot the Project can't hold goes to the app data `rescue/` folder. Rules:
//! `docs/core-architecture.md`, "Snapshots made by the core".

use crate::names::DOCUMENT_EXT;
use crate::{atomic, CoreError};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::fs;
use std::path::{Path, PathBuf};
use std::str::FromStr;
use std::time::{SystemTime, UNIX_EPOCH};

/// How many automatic snapshots an Item keeps.
pub const KEEP: usize = 20;

const SNAPSHOTS_DIR: &str = "snapshots";
const LIST_FILE: &str = "snapshots.json";

/// Why a snapshot was made.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum SnapshotReason {
    /// The side that lost a File changed outside Lazuli dialog.
    OutsideConflict,
    /// The Document's file was deleted from outside.
    Deleted,
    /// Unsaved text from a window closed after a failed save.
    CloseAnyway,
}

impl SnapshotReason {
    pub fn as_str(self) -> &'static str {
        match self {
            SnapshotReason::OutsideConflict => "outside-conflict",
            SnapshotReason::Deleted => "deleted",
            SnapshotReason::CloseAnyway => "close-anyway",
        }
    }
}

impl FromStr for SnapshotReason {
    type Err = ();

    fn from_str(s: &str) -> Result<Self, ()> {
        match s {
            "outside-conflict" => Ok(SnapshotReason::OutsideConflict),
            "deleted" => Ok(SnapshotReason::Deleted),
            "close-anyway" => Ok(SnapshotReason::CloseAnyway),
            _ => Err(()),
        }
    }
}

/// One line of `snapshots.json`. Keys Lazuli does not know (the later feature's titles) are kept.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SnapshotEntry {
    pub file: String,
    pub reason: String,
    /// UTC, as `YYYY-MM-DDTHH:MM:SSZ`.
    pub created: String,
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

impl SnapshotEntry {
    /// Made by the core, with no title and a plain file name: the only kind retention may delete. A
    /// name with a path in it never counts, so a damaged or hand-edited list cannot point retention
    /// outside the Item's snapshot folder.
    fn is_automatic(&self) -> bool {
        self.reason.parse::<SnapshotReason>().is_ok()
            && !self.extra.contains_key("title")
            && is_plain_name(&self.file)
    }
}

fn is_plain_name(name: &str) -> bool {
    !name.is_empty()
        && name != "."
        && name != ".."
        && !name.contains(['/', '\\', '\0'])
        && Path::new(name).components().count() == 1
}

/// Where a snapshot went.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "where", rename_all = "kebab-case")]
pub enum Stored {
    /// In the Project, as this file name inside `.lazuli/snapshots/<id>/`.
    Project { file: String },
    /// In the app data `rescue/` folder because the Project could not hold it.
    Rescue { path: PathBuf },
}

/// Writes `bytes` as a snapshot of Item `id`, stamped with the current time.
pub fn write(
    lazuli_dir: &Path,
    rescue_dir: Option<&Path>,
    project_name: &str,
    id: &str,
    bytes: &[u8],
    reason: SnapshotReason,
) -> Result<Stored, CoreError> {
    write_at(
        lazuli_dir,
        rescue_dir,
        project_name,
        id,
        bytes,
        reason,
        SystemTime::now(),
    )
}

/// [`write`] with the time given, so tests need no clock.
///
/// The snapshot file is written first, then listed, then retention runs. A listing or retention failure
/// leaves the snapshot in place (an unlisted file is never deleted), so only a failed file write falls
/// back to `rescue_dir`, as `rescue/<project_name>/<id>-<time>.md`. With no `rescue_dir`, or when that
/// fails too, the error comes back.
pub fn write_at(
    lazuli_dir: &Path,
    rescue_dir: Option<&Path>,
    project_name: &str,
    id: &str,
    bytes: &[u8],
    reason: SnapshotReason,
    now: SystemTime,
) -> Result<Stored, CoreError> {
    let (stamp, created) = stamps(now);
    match write_in_project(lazuli_dir, id, bytes, reason, &stamp, &created) {
        Ok(file) => Ok(Stored::Project { file }),
        Err(err) => match rescue_dir {
            Some(rescue) => {
                let dir = rescue.join(project_name);
                fs::create_dir_all(&dir)?;
                let path = write_numbered(&dir, &format!("{id}-{stamp}"), bytes)?;
                Ok(Stored::Rescue { path })
            }
            None => Err(err),
        },
    }
}

/// The snapshots listed for Item `id`, oldest first. A missing or damaged list is empty.
pub fn list(lazuli_dir: &Path, id: &str) -> Vec<SnapshotEntry> {
    read_list(&item_dir(lazuli_dir, id))
}

fn item_dir(lazuli_dir: &Path, id: &str) -> PathBuf {
    lazuli_dir.join(SNAPSHOTS_DIR).join(id)
}

fn read_list(dir: &Path) -> Vec<SnapshotEntry> {
    fs::read(dir.join(LIST_FILE))
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

/// A `snapshots.json` that cannot be read is renamed to `snapshots.json.damaged` (or `.damaged 2`…), so a fresh list never
/// overwrites what it held.
fn set_damaged_list_aside(dir: &Path) {
    let path = dir.join(LIST_FILE);
    let Ok(bytes) = fs::read(&path) else { return };
    if serde_json::from_slice::<Vec<SnapshotEntry>>(&bytes).is_err() {
        let mut n = 1u32;
        loop {
            let name = if n == 1 {
                format!("{LIST_FILE}.damaged")
            } else {
                format!("{LIST_FILE}.damaged {n}")
            };
            let target = dir.join(name);
            if !target.exists() {
                let _ = fs::rename(&path, target);
                break;
            }
            n += 1;
        }
    }
}

fn write_in_project(
    lazuli_dir: &Path,
    id: &str,
    bytes: &[u8],
    reason: SnapshotReason,
    stamp: &str,
    created: &str,
) -> Result<String, CoreError> {
    let dir = item_dir(lazuli_dir, id);
    fs::create_dir_all(&dir)?;
    let path = write_numbered(&dir, stamp, bytes)?;
    let file = path
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    set_damaged_list_aside(&dir);
    let mut entries = read_list(&dir);
    entries.push(SnapshotEntry {
        file: file.clone(),
        reason: reason.as_str().to_string(),
        created: created.to_string(),
        extra: Map::new(),
    });
    retain_newest(&dir, &mut entries, &file);
    if let Ok(mut text) = serde_json::to_string_pretty(&entries) {
        text.push('\n');
        let _ = atomic::write(&dir.join(LIST_FILE), text.as_bytes());
    }
    Ok(file)
}

/// Writes `<dir>/<base>.md`, or `<base> 2.md`, `<base> 3.md`… when that name is taken.
fn write_numbered(dir: &Path, base: &str, bytes: &[u8]) -> Result<PathBuf, CoreError> {
    let mut n = 1u32;
    loop {
        let name = if n == 1 {
            format!("{base}{DOCUMENT_EXT}")
        } else {
            format!("{base} {n}{DOCUMENT_EXT}")
        };
        let path = dir.join(name);
        if !path.exists() {
            atomic::write(&path, bytes)?;
            return Ok(path);
        }
        n += 1;
    }
}

/// Deletes the oldest automatic snapshots beyond [`KEEP`], never the one just written (`fresh`). An entry
/// whose file cannot be deleted stays listed; one whose file is already gone is dropped.
fn retain_newest(dir: &Path, entries: &mut Vec<SnapshotEntry>, fresh: &str) {
    let mut automatic: Vec<usize> = (0..entries.len())
        .filter(|&i| entries[i].is_automatic())
        .collect();
    if automatic.len() <= KEEP {
        return;
    }
    automatic.sort_by(|&a, &b| entries[a].created.cmp(&entries[b].created).then(a.cmp(&b)));
    let surplus = automatic.len() - KEEP;
    let mut drop = Vec::new();
    for &i in automatic
        .iter()
        .filter(|&&i| entries[i].file != fresh)
        .take(surplus)
    {
        match fs::remove_file(dir.join(&entries[i].file)) {
            Ok(()) => drop.push(i),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => drop.push(i),
            Err(_) => {}
        }
    }
    drop.sort_unstable();
    for i in drop.into_iter().rev() {
        entries.remove(i);
    }
}

/// The file-name stamp (`YYYY-MM-DDTHH-MM-SSZ`) and the listed time (`YYYY-MM-DDTHH:MM:SSZ`) of `time`, in UTC.
fn stamps(time: SystemTime) -> (String, String) {
    let secs = time
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let (days, rem) = (secs.div_euclid(86_400), secs.rem_euclid(86_400));
    let (year, month, day) = civil_from_days(days);
    let (h, m, s) = (rem / 3600, rem % 3600 / 60, rem % 60);
    (
        format!("{year:04}-{month:02}-{day:02}T{h:02}-{m:02}-{s:02}Z"),
        format!("{year:04}-{month:02}-{day:02}T{h:02}:{m:02}:{s:02}Z"),
    )
}

/// Days since 1970-01-01 to a proleptic Gregorian date (Howard Hinnant's algorithm).
fn civil_from_days(days: i64) -> (i64, i64, i64) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + i64::from(month <= 2);
    (year, month, day)
}
