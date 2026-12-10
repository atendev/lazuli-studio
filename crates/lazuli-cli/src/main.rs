//! The `lazuli` command line.

use clap::{Parser, Subcommand};
use lazuli_core::project::{OpenOutcome, Registry};
use lazuli_core::CoreError;
use std::path::PathBuf;
use std::process::ExitCode;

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
}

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
        Ok(()) => ExitCode::SUCCESS,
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

fn run(cli: &Cli) -> Result<(), CoreError> {
    let registry = Registry::default();
    match &cli.command {
        Command::New { dir, name } => {
            lazuli_core::names::check_name(name)?;
            std::fs::create_dir_all(dir)?;
            let project = registry.create(dir, name)?;
            let view = project.view(None);
            if cli.json {
                print_json(&view)?;
            } else {
                println!("Created {}", view.path);
            }
        }
        Command::Tree { project } => match registry.open(project)? {
            OpenOutcome::Opened(project) => print_json(&project.view(None).tree)?,
            OpenOutcome::AlreadyOpen { .. } => unreachable!("a fresh registry holds no Project"),
        },
    }
    Ok(())
}

fn print_json<T: serde::Serialize>(value: &T) -> Result<(), CoreError> {
    let text = serde_json::to_string_pretty(value).map_err(|e| CoreError::Io {
        message: e.to_string(),
    })?;
    println!("{text}");
    Ok(())
}
