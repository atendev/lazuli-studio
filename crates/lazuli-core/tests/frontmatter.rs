use lazuli_core::frontmatter::split;
use proptest::prelude::*;

#[test]
fn no_block() {
    insta::assert_debug_snapshot!(split("Just a body.\nSecond line.\n"));
}

#[test]
fn empty_block() {
    insta::assert_debug_snapshot!(split("---\n---\nBody\n"));
}

#[test]
fn block_with_comments() {
    insta::assert_debug_snapshot!(split(
        "---\n# a comment\nsynopsis: One line\n  # indented comment\nlabel: \"Draft\" # trailing\n---\n\nBody text\n"
    ));
}

#[test]
fn unclosed_fence_is_all_body() {
    insta::assert_debug_snapshot!(split("---\nsynopsis: never closed\n\nBody\n"));
}

#[test]
fn crlf_block() {
    insta::assert_debug_snapshot!(split("---\r\nlabel: x\r\n---\r\nBody\r\n"));
}

#[test]
fn closing_fence_at_end_of_file_without_newline() {
    insta::assert_debug_snapshot!(split("---\nlabel: x\n---"));
}

#[test]
fn fence_must_open_on_the_first_line() {
    let s = split("\n---\nlabel: x\n---\nBody");
    assert!(!s.has_block());
    assert_eq!(s.body, "\n---\nlabel: x\n---\nBody");
}

#[test]
fn longer_dash_runs_are_not_fences() {
    assert!(!split("----\nlabel: x\n----\nBody").has_block());
    let s = split("---\nlabel: x\n----\n---\nBody");
    assert_eq!(s.yaml, "label: x\n----\n");
    assert_eq!(s.body, "Body");
}

#[test]
fn a_scene_break_after_the_block_stays_in_the_body() {
    let s = split("---\nlabel: x\n---\n* * *\n---\ntext");
    assert_eq!(s.body, "* * *\n---\ntext");
}

#[test]
fn empty_input() {
    let s = split("");
    assert!(!s.has_block());
    assert_eq!((s.head, s.yaml, s.body), ("", "", ""));
}

proptest! {
    #[test]
    fn head_and_body_rejoin_to_the_input(text in "(\\PC|\\n|\\r|-){0,200}") {
        let s = split(&text);
        let joined = format!("{}{}", s.head, s.body);
        prop_assert_eq!(joined.as_str(), text.as_str());
    }

    #[test]
    fn rejoins_for_fence_shaped_input(
        lines in proptest::collection::vec(prop_oneof![Just("---"), Just("----"), Just("a: b"), Just(""), Just("# c")], 0..12),
        crlf in any::<bool>(),
        final_newline in any::<bool>(),
    ) {
        let eol = if crlf { "\r\n" } else { "\n" };
        let mut text = lines.join(eol);
        if final_newline { text.push_str(eol); }
        let s = split(&text);
        let joined = format!("{}{}", s.head, s.body);
        prop_assert_eq!(joined.as_str(), text.as_str());
        if s.has_block() {
            prop_assert!(s.head.starts_with("---"));
            prop_assert!(s.head.contains(s.yaml));
        } else {
            prop_assert_eq!(s.head, "");
        }
    }
}
