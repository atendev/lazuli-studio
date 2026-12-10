use lazuli_core::CoreError;
use serde_json::json;

fn tag(e: &CoreError) -> serde_json::Value {
    serde_json::to_value(e).unwrap()
}

#[test]
fn unit_kinds_serialise_to_their_tag() {
    let cases = [
        (CoreError::NotAProject, "NotAProject"),
        (CoreError::FormatTooNew, "FormatTooNew"),
        (CoreError::Damaged, "Damaged"),
        (CoreError::NameBlocked, "NameBlocked"),
        (CoreError::NameTaken, "NameTaken"),
        (CoreError::NotFound, "NotFound"),
        (CoreError::NotText, "NotText"),
    ];
    for (err, name) in cases {
        assert_eq!(tag(&err), json!({ "kind": name }), "{name}");
    }
}

#[test]
fn io_carries_its_message() {
    let err = CoreError::Io {
        message: "disk on fire".into(),
    };
    assert_eq!(
        tag(&err),
        json!({ "kind": "Io", "message": "disk on fire" })
    );
}

#[test]
fn every_kind_round_trips() {
    let all = [
        CoreError::NotAProject,
        CoreError::FormatTooNew,
        CoreError::Damaged,
        CoreError::NameBlocked,
        CoreError::NameTaken,
        CoreError::NotFound,
        CoreError::NotText,
        CoreError::Io {
            message: "x".into(),
        },
    ];
    for err in all {
        let back: CoreError = serde_json::from_value(tag(&err)).unwrap();
        assert_eq!(back, err);
    }
}

#[test]
fn exit_codes_are_distinct_and_never_zero_or_one() {
    let all = [
        CoreError::NotAProject,
        CoreError::FormatTooNew,
        CoreError::Damaged,
        CoreError::NameBlocked,
        CoreError::NameTaken,
        CoreError::NotFound,
        CoreError::NotText,
        CoreError::Io {
            message: String::new(),
        },
    ];
    let mut codes: Vec<i32> = all.iter().map(CoreError::exit_code).collect();
    assert!(codes.iter().all(|c| *c >= 2));
    codes.sort();
    codes.dedup();
    assert_eq!(codes.len(), all.len());
}

#[test]
fn io_errors_convert() {
    let missing = std::io::Error::from(std::io::ErrorKind::NotFound);
    assert_eq!(CoreError::from(missing), CoreError::NotFound);
    let denied = std::io::Error::new(std::io::ErrorKind::PermissionDenied, "nope");
    assert!(
        matches!(CoreError::from(denied), CoreError::Io { message } if message.contains("nope"))
    );
}
