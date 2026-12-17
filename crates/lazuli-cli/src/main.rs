//! The `lazuli` command line.

use clap::{Parser, Subcommand};
use lazuli_core::binder::{Binder, DirTrash, ItemKind, Node, Section, SystemTrash, Trasher};
use lazuli_core::document::SaveOutcome;
use lazuli_core::merge::{merge3, Merge};
use lazuli_core::project::{OpenOutcome, Project, Registry};
use lazuli_core::reconcile::ReconcileReport;
use lazuli_core::snapshots::{SnapshotReason, Stored};
use lazuli_core::watch::{watch, WatchMode, WatchOptions};
use lazuli_core::CoreError;
use lazuli_core::{Event, EventSink};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::{Arc, Mutex};

#[derive(Parser)]
#[command(name = "lazuli", version = lazuli_core::VERSION, about = "Drives the Lazuli core from the command line")]
struct Cli {
    /// Print the result as JSON; errors are printed to stderr as JSON with the `kind` tag.
    #[arg(long, global = true)]
    json: bool,
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// Create a Project named NAME inside DIR.
    New { dir: PathBuf, name: String },
    /// Open a Project and print its binder.
    Tree { project: PathBuf },
    /// Add a Document, or a Folder with --folder, inside PARENT (a section, a Folder path or `id:<ULID>`).
    Add {
        project: PathBuf,
        parent: String,
        /// A Document's title or a Folder's name; left off, it is named Untitled.
        name: Option<String>,
        #[arg(long)]
        folder: bool,
        /// Position inside PARENT; the end when left off.
        #[arg(long)]
        index: Option<usize>,
    },
    /// Rename an Item (a path or `id:<ULID>`).
    Rename {
        project: PathBuf,
        item: String,
        name: String,
    },
    /// Move an Item into PARENT.
    Move {
        project: PathBuf,
        item: String,
        parent: String,
        /// The Item's final position inside PARENT; the end when left off.
        #[arg(long)]
        index: Option<usize>,
    },
    /// Open a Project and print what changed on disk while Lazuli was closed.
    Reconcile { project: PathBuf },
    /// Watch a Project and print a JSON line for each change made from outside, until stopped.
    Watch {
        project: PathBuf,
        /// A Document to hold open (a path or `id:<ULID>`), so its edits and deletion print as
        /// `document_changed` and `document_missing`.
        #[arg(long)]
        document: Option<String>,
    },
    /// Move an Item to the Trash.
    Trash { project: PathBuf, item: String },
    /// Put an Item in the Trash back where it came from.
    PutBack { project: PathBuf, item: String },
    /// Move one top-level Item in the Trash to the system trash for good.
    Remove {
        project: PathBuf,
        item: String,
        /// Use this folder instead of the system trash (for tests).
        #[arg(long, hide = true)]
        trash_dir: Option<PathBuf>,
    },
    /// Move everything in the Trash to the system trash.
    EmptyTrash {
        project: PathBuf,
        /// Use this folder instead of the system trash (for tests).
        #[arg(long, hide = true)]
        trash_dir: Option<PathBuf>,
    },
    /// Print a Document's text (`\n` line breaks, no byte order mark); its hash goes to stderr.
    Cat { project: PathBuf, item: String },
    /// Save stdin as a Document's text and print the result.
    Save {
        project: PathBuf,
        item: String,
        /// The hash the text was based on; the Document's current hash when left off.
        #[arg(long, conflicts_with = "base_file")]
        base: Option<String>,
        /// A file holding the text the stdin text was based on; the save merges over it when the disk changed.
        #[arg(long)]
        base_file: Option<PathBuf>,
    },
    /// Save stdin as a snapshot of an Item, with REASON (`outside-conflict`, `deleted` or `close-anyway`).
    Snapshot {
        project: PathBuf,
        item: String,
        #[arg(value_parser = parse_reason)]
        reason: SnapshotReason,
        /// Use this folder instead of the app data `rescue/` folder (for tests).
        #[arg(long, hide = true)]
        rescue_dir: Option<PathBuf>,
    },
    /// Save two 1 MiB texts alternately, forever, printing `saved` after each save (the kill-mid-save test kills it).
    #[cfg(debug_assertions)]
    #[command(hide = true)]
    SaveLoop { project: PathBuf, item: String },
    /// Three-way merge of MINE and THEIRS over BASE (three files); exits 10 on a conflict.
    #[command(hide = true)]
    Merge {
        base: PathBuf,
        mine: PathBuf,
        theirs: PathBuf,
    },
}

/// One of the two 1 MiB texts `save-loop` alternates: `tag`, a line number and a line break per line.
#[cfg(debug_assertions)]
fn loop_text(tag: char) -> String {
    let mut text = String::new();
    let mut line = 0u32;
    while text.len() < 1 << 20 {
        line += 1;
        text.push_str(&format!("{tag} line {line:07}\n"));
    }
    text
}

fn parse_reason(s: &str) -> Result<SnapshotReason, String> {
    s.parse()
        .map_err(|_| "expected outside-conflict, deleted or close-anyway".to_string())
}

/// The exit code of a conflicting `merge`.
const EXIT_CONFLICT: u8 = 10;

fn main() -> ExitCode {
    let cli = match Cli::try_parse() {
        Ok(cli) => cli,
        Err(err) => {
            let usage_error = err.use_stderr();
            let _ = err.print();
            return ExitCode::from(if usage_error { 1 } else { 0 });
        }
    };
    match run(&cli) {
        Ok(code) => ExitCode::from(code),
        Err(err) => {
            if cli.json {
                eprintln!("{}", serde_json::to_string(&err).unwrap_or_default());
            } else {
                eprintln!("lazuli: {err}");
            }
            ExitCode::from(err.exit_code() as u8)
        }
    }
}

fn run(cli: &Cli) -> Result<u8, CoreError> {
    let registry = Registry::default();
    match &cli.command {
        Command::New { dir, name } => new_project(cli, &registry, dir, name),
        Command::Tree { project } => tree(cli, &registry, project),
        Command::Watch { project, document } => {
            watch_project(&registry, project, document.as_deref())
        }
        Command::Reconcile { project } => reconcile(cli, &registry, project),
        Command::Add {
            project,
            parent,
            name,
            folder,
            index,
        } => add(
            cli,
            &registry,
            project,
            parent,
            name.as_deref(),
            *folder,
            *index,
        ),
        Command::Rename {
            project,
            item,
            name,
        } => with_item(cli, &registry, project, item, |project, id| {
            project.item_rename(id, name)
        }),
        Command::Move {
            project,
            item,
            parent,
            index,
        } => with_item(cli, &registry, project, item, |project, id| {
            let parent = project.resolve_parent(parent)?;
            project.item_move(id, &parent, *index)
        }),
        Command::Trash { project, item } => {
            with_item(cli, &registry, project, item, |project, id| {
                project.item_trash(id)
            })
        }
        Command::PutBack { project, item } => {
            with_item(cli, &registry, project, item, |project, id| {
                project.item_put_back(id)
            })
        }
        Command::Remove {
            project,
            item,
            trash_dir,
        } => remove(cli, &registry, project, item, trash_dir.as_deref()),
        Command::EmptyTrash { project, trash_dir } => {
            empty_trash(cli, &registry, project, trash_dir.as_deref())
        }
        Command::Cat { project, item } => cat(cli, &registry, project, item),
        Command::Save {
            project,
            item,
            base,
            base_file,
        } => save(
            cli,
            &registry,
            project,
            item,
            base.as_deref(),
            base_file.as_deref(),
        ),
        #[cfg(debug_assertions)]
        Command::SaveLoop { project, item } => save_loop(&registry, project, item),
        Command::Snapshot {
            project,
            item,
            reason,
            rescue_dir,
        } => snapshot(cli, &registry, project, item, *reason, rescue_dir.as_ref()),
        Command::Merge { base, mine, theirs } => merge(cli, base, mine, theirs),
    }
}

fn new_project(cli: &Cli, registry: &Registry, dir: &Path, name: &str) -> Result<u8, CoreError> {
    lazuli_core::names::check_name(name)?;
    std::fs::create_dir_all(dir)?;
    let project = registry.create(dir, name)?;
    let view = project.view(None);
    if cli.json {
        print_json(&view)?;
    } else {
        println!("Created {}", view.path);
    }
    Ok(0)
}

fn tree(cli: &Cli, registry: &Registry, path: &Path) -> Result<u8, CoreError> {
    let project = open(registry, path)?;
    let tree = project.binder_get();
    if cli.json {
        print_json(&tree)?;
    } else {
        print!("{}", tree_text(&tree));
    }
    Ok(0)
}

fn reconcile(cli: &Cli, registry: &Registry, path: &Path) -> Result<u8, CoreError> {
    let project = open(registry, path)?;
    let changes = project.open_report();
    let links = project.link_report();
    if links.recovered {
        eprintln!(
            "finished an interrupted rename: rewrote links in {} Documents",
            links.rewritten
        );
        for failure in &links.failed {
            eprintln!("could not rewrite {}: {}", failure.path, failure.error);
        }
    }
    if cli.json {
        print_json(changes)?;
    } else {
        print!("{}", reconcile_text(changes));
    }
    Ok(0)
}

fn add(
    cli: &Cli,
    registry: &Registry,
    path: &Path,
    parent: &str,
    name: Option<&str>,
    folder: bool,
    index: Option<usize>,
) -> Result<u8, CoreError> {
    let mut project = open(registry, path)?;
    let parent = project.resolve_parent(parent)?;
    let kind = if folder {
        ItemKind::Folder
    } else {
        ItemKind::Document
    };
    let node = project.item_create(&parent, index, kind, name)?;
    let path = project.item_path(&node.id)?;
    report(
        cli,
        &serde_json::json!({ "id": node.id, "name": node.name, "path": path }),
        &path,
    )?;
    Ok(0)
}

/// Opens the Project, resolves `item`, applies `change` to it and reports the Item's new path.
fn with_item(
    cli: &Cli,
    registry: &Registry,
    path: &Path,
    item: &str,
    change: impl FnOnce(&mut Project, &str) -> Result<(), CoreError>,
) -> Result<u8, CoreError> {
    let (mut project, id) = open_item(registry, path, item)?;
    change(&mut project, &id)?;
    report_item(cli, &project, &id)?;
    Ok(0)
}

fn remove(
    cli: &Cli,
    registry: &Registry,
    path: &Path,
    item: &str,
    trash_dir: Option<&Path>,
) -> Result<u8, CoreError> {
    let (mut project, id) = open_item(registry, path, item)?;
    let trasher: Box<dyn Trasher> = match trash_dir {
        Some(dir) => Box::new(DirTrash::new(dir)),
        None => Box::new(SystemTrash),
    };
    project.trash_remove(&id, trasher.as_ref())?;
    report(
        cli,
        &serde_json::json!({ "removed": id }),
        &format!("Removed {item}"),
    )?;
    Ok(0)
}

fn empty_trash(
    cli: &Cli,
    registry: &Registry,
    path: &Path,
    trash_dir: Option<&Path>,
) -> Result<u8, CoreError> {
    let mut project = open(registry, path)?;
    let trasher: Box<dyn Trasher> = match trash_dir {
        Some(dir) => Box::new(DirTrash::new(dir)),
        None => Box::new(SystemTrash),
    };
    let emptied = project.trash_empty(trasher.as_ref())?;
    report(
        cli,
        &serde_json::json!({ "emptied": emptied }),
        &format!("Emptied {emptied}"),
    )?;
    Ok(0)
}

fn cat(cli: &Cli, registry: &Registry, path: &Path, item: &str) -> Result<u8, CoreError> {
    let (mut project, id) = open_item(registry, path, item)?;
    let opened = project.document_open(&id)?;
    if cli.json {
        print_json(&opened)?;
    } else {
        print_text(&opened.text)?;
        eprintln!("hash {}", opened.hash);
    }
    Ok(0)
}

fn save(
    cli: &Cli,
    registry: &Registry,
    path: &Path,
    item: &str,
    base: Option<&str>,
    base_file: Option<&Path>,
) -> Result<u8, CoreError> {
    let text = read_stdin()?;
    let (mut project, id) = open_item(registry, path, item)?;
    let hash = match (base_file, base) {
        (Some(file), _) => {
            let base_text = std::fs::read_to_string(file)?;
            project.document_open_with_base(&id, &base_text)?
        }
        (None, Some(base)) => {
            project.document_open(&id)?;
            base.to_string()
        }
        (None, None) => project.document_open(&id)?.hash,
    };
    let outcome = project.document_save(&id, &hash, &text)?;
    report(cli, &to_value(&outcome)?, &outcome_text(&outcome))?;
    Ok(0)
}

/// Debug builds only: the kill-mid-save test starts it and kills it between saves.
#[cfg(debug_assertions)]
fn save_loop(registry: &Registry, path: &Path, item: &str) -> Result<u8, CoreError> {
    let (mut project, id) = open_item(registry, path, item)?;
    let mut hash = project.document_open(&id)?.hash;
    let texts = [loop_text('B'), loop_text('A')];
    for text in texts.iter().cycle() {
        match project.document_save(&id, &hash, text)? {
            SaveOutcome::Saved { hash: new } | SaveOutcome::Unchanged { hash: new } => {
                hash = new;
                println!("saved");
            }
            other => {
                return Err(CoreError::Io {
                    message: format!("save-loop: {other:?}"),
                })
            }
        }
    }
    Ok(0)
}

fn snapshot(
    cli: &Cli,
    registry: &Registry,
    path: &Path,
    item: &str,
    reason: SnapshotReason,
    rescue_dir: Option<&PathBuf>,
) -> Result<u8, CoreError> {
    let text = read_stdin()?;
    let (mut project, id) = open_item(registry, path, item)?;
    project.set_rescue_dir(rescue_dir.cloned());
    let stored = project.snapshot_write(&id, &text, reason)?;
    let line = match &stored {
        Stored::Project { file } => format!("Snapshot {file}"),
        Stored::Rescue { path } => format!("Rescue {}", path.display()),
    };
    report(cli, &to_value(&stored)?, &line)?;
    Ok(0)
}

fn merge(cli: &Cli, base: &Path, mine: &Path, theirs: &Path) -> Result<u8, CoreError> {
    let read = |p: &Path| std::fs::read_to_string(p).map_err(CoreError::from);
    match merge3(&read(base)?, &read(mine)?, &read(theirs)?) {
        Merge::Clean(text) => {
            if cli.json {
                print_json(&serde_json::json!({ "result": "merged", "text": text }))?;
            } else {
                print_text(&text)?;
            }
            Ok(0)
        }
        Merge::Conflict => {
            if cli.json {
                print_json(&serde_json::json!({ "result": "conflict" }))?;
            } else {
                eprintln!("lazuli: conflict");
            }
            Ok(EXIT_CONFLICT)
        }
    }
}

fn read_stdin() -> Result<String, CoreError> {
    let mut text = String::new();
    std::io::stdin()
        .read_to_string(&mut text)
        .map_err(|_| CoreError::NotText)?;
    Ok(text)
}

fn to_value<T: serde::Serialize>(value: &T) -> Result<serde_json::Value, CoreError> {
    serde_json::to_value(value).map_err(|e| CoreError::Io {
        message: e.to_string(),
    })
}

fn open_item(registry: &Registry, path: &Path, item: &str) -> Result<(Project, String), CoreError> {
    let project = open(registry, path)?;
    let id = project.resolve_item(item)?;
    Ok((project, id))
}

fn print_text(text: &str) -> Result<(), CoreError> {
    let mut out = std::io::stdout().lock();
    out.write_all(text.as_bytes())?;
    out.flush()?;
    Ok(())
}

fn outcome_text(outcome: &SaveOutcome) -> String {
    match outcome {
        SaveOutcome::Saved { hash } => format!("Saved {hash}"),
        SaveOutcome::Unchanged { hash } => format!("Unchanged {hash}"),
        SaveOutcome::Merged { hash, .. } => format!("Merged {hash}"),
        SaveOutcome::Conflict { disk_hash, .. } => format!("Conflict {disk_hash}"),
        SaveOutcome::Missing => "Missing".to_string(),
    }
}

fn print_json<T: serde::Serialize>(value: &T) -> Result<(), CoreError> {
    let text = serde_json::to_string_pretty(value).map_err(|e| CoreError::Io {
        message: e.to_string(),
    })?;
    println!("{text}");
    Ok(())
}

/// Prints one JSON line per outside change until the process is stopped. Another process's saves are told
/// from edits by the hash cache on disk, so `lazuli save` from a second shell prints nothing.
fn watch_project(
    registry: &Registry,
    path: &Path,
    document: Option<&str>,
) -> Result<u8, CoreError> {
    let mut project = open(registry, path)?;
    if let Some(spec) = document {
        let id = project.resolve_item(spec)?;
        project.document_open(&id)?;
    }
    let root = project.root().to_path_buf();
    let project = Arc::new(Mutex::new(project));
    let options = WatchOptions {
        share_index: true,
        on_report: Some(Arc::new(|report| {
            let mut line = serde_json::json!({ "event": "outside_change" });
            if let (Some(line), Ok(serde_json::Value::Object(fields))) =
                (line.as_object_mut(), serde_json::to_value(report))
            {
                line.extend(fields);
            }
            print_line(&line);
        })),
        ..WatchOptions::default()
    };
    let handle = watch(project, Arc::new(PrintSink), options)?;
    eprintln!(
        "lazuli: watching {} ({})",
        root.display(),
        match handle.mode() {
            WatchMode::Native => "native",
            WatchMode::Poll => "polling",
        }
    );
    loop {
        std::thread::park();
    }
}

/// Prints each event as one JSON line.
struct PrintSink;

impl EventSink for PrintSink {
    fn emit(&self, event: Event) {
        if let Ok(line) = serde_json::to_value(&event) {
            print_line(&line);
        }
    }
}

fn print_line(line: &serde_json::Value) {
    let mut out = std::io::stdout().lock();
    let _ = writeln!(out, "{line}");
    let _ = out.flush();
}

fn open(registry: &Registry, path: &Path) -> Result<Project, CoreError> {
    match registry.open(path)? {
        OpenOutcome::Opened(project) => {
            let mut project = *project;
            #[cfg(debug_assertions)]
            stop_on_crash_env(&mut project);
            Ok(project)
        }
        OpenOutcome::AlreadyOpen { .. } => unreachable!("a fresh registry holds no Project"),
    }
}

/// Debug builds only: `LAZULI_TEST_CRASH_AFTER_RENAME` exits 86 after the disk rename and
/// `LAZULI_TEST_CRASH_AFTER_REWRITES=<n>` exits 87 after n Documents are rewritten, so the crash tests
/// can check recovery.
#[cfg(debug_assertions)]
fn stop_on_crash_env(project: &mut Project) {
    use lazuli_core::journal::RewriteStage;
    let after_rename = std::env::var_os("LAZULI_TEST_CRASH_AFTER_RENAME").is_some();
    let after_rewrites = std::env::var("LAZULI_TEST_CRASH_AFTER_REWRITES")
        .ok()
        .and_then(|n| n.parse::<usize>().ok());
    project.set_rewrite_probe(move |stage| match stage {
        RewriteStage::AfterRename if after_rename => std::process::exit(86),
        RewriteStage::AfterRewrites(n) if Some(n) == after_rewrites => std::process::exit(87),
        _ => {}
    });
}

fn report(cli: &Cli, json: &serde_json::Value, text: &str) -> Result<(), CoreError> {
    if cli.json {
        print_json(json)
    } else {
        println!("{text}");
        Ok(())
    }
}

fn report_item(cli: &Cli, project: &Project, id: &str) -> Result<(), CoreError> {
    let path = project.item_path(id)?;
    let links = project.link_report();
    let mut json = serde_json::json!({ "id": id, "path": path });
    let mut text = path;
    if links.rewritten > 0 || !links.failed.is_empty() {
        json["links"] = to_value(links)?;
        text.push_str(&format!("\nrewrote links in {} Documents", links.rewritten));
        for failure in &links.failed {
            text.push_str(&format!(
                "\ncould not rewrite {}: {}",
                failure.path, failure.error
            ));
        }
    }
    report(cli, &json, &text)
}

/// The report as one line per change, or a single line when nothing changed.
fn reconcile_text(report: &ReconcileReport) -> String {
    if report.is_empty() {
        return "No outside changes\n".to_string();
    }
    let mut out = String::new();
    for c in &report.added {
        out.push_str(&format!("added    {} ({})\n", c.path, c.id));
    }
    for r in &report.renamed {
        out.push_str(&format!("renamed  {} -> {} ({})\n", r.from, r.to, r.id));
    }
    for c in &report.returned {
        out.push_str(&format!("returned {} ({})\n", c.path, c.id));
    }
    for c in &report.recreated {
        out.push_str(&format!("recreated {} ({})\n", c.path, c.id));
    }
    for c in &report.missing {
        out.push_str(&format!("missing  {} ({})\n", c.path, c.id));
    }
    for c in &report.edited {
        out.push_str(&format!("edited   {} ({})\n", c.path, c.id));
    }
    out
}

/// The Binder as indented text: a line per section, Folders end in `/`, two spaces per level.
fn tree_text(binder: &Binder) -> String {
    fn walk(nodes: &[Node], depth: usize, out: &mut String) {
        for node in nodes {
            let pad = "  ".repeat(depth);
            let slash = if node.is_folder() { "/" } else { "" };
            out.push_str(&format!("{pad}{}{slash}\n", node.name));
            if let Some(children) = &node.children {
                walk(children, depth + 1, out);
            }
        }
    }
    let mut out = String::new();
    for section in Section::ALL {
        out.push_str(section.dir_name());
        out.push('\n');
        walk(binder.list(section), 1, &mut out);
    }
    out
}
