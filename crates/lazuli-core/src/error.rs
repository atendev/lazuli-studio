//! The one error type every core command returns.

use serde::{Deserialize, Serialize};

/// A core failure, serialised with its kind as the `kind` tag so the UI and the CLI's JSON output share it.
///
/// A save conflict is a normal result, not an error.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, thiserror::Error)]
#[serde(tag = "kind")]
pub enum CoreError {
    #[error("not a Lazuli Project")]
    NotAProject,
    #[error("the Project was made by a newer version of Lazuli")]
    FormatTooNew,
    #[error("a Project file is damaged")]
    Damaged,
    #[error("that name is not allowed")]
    NameBlocked,
    #[error("that name is already taken")]
    NameTaken,
    #[error("not found")]
    NotFound,
    #[error("not a text file Lazuli can open")]
    NotText,
    #[error("disk error: {message}")]
    Io { message: String },
}

impl CoreError {
    /// The CLI exit code for this kind. 0 is success and 1 is a usage error, so kinds start at 2.
    pub fn exit_code(&self) -> i32 {
        match self {
            CoreError::NotAProject => 2,
            CoreError::FormatTooNew => 3,
            CoreError::Damaged => 4,
            CoreError::NameBlocked => 5,
            CoreError::NameTaken => 6,
            CoreError::NotFound => 7,
            CoreError::NotText => 8,
            CoreError::Io { .. } => 9,
        }
    }
}

impl From<std::io::Error> for CoreError {
    fn from(err: std::io::Error) -> Self {
        if err.kind() == std::io::ErrorKind::NotFound {
            CoreError::NotFound
        } else {
            CoreError::Io {
                message: err.to_string(),
            }
        }
    }
}
