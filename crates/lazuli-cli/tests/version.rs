use assert_cmd::Command;
use predicates::str::starts_with;

#[test]
fn version_flag_prints_the_core_version() {
    Command::cargo_bin("lazuli")
        .unwrap()
        .arg("--version")
        .assert()
        .success()
        .stdout(starts_with(format!("lazuli {}", lazuli_core::VERSION)));
}

#[test]
fn unknown_arguments_exit_non_zero() {
    Command::cargo_bin("lazuli")
        .unwrap()
        .arg("nope")
        .assert()
        .code(2);
}
