use lazuli_core::names::{
    check_document_name, check_folder_rename, check_free, check_name, clashes, find_clash, fold,
    has_document_ext, split_document_ext, strip_document_ext, unique_name, untitled, NameProblem,
};
use lazuli_core::CoreError;
use proptest::prelude::*;
use unicode_normalization::UnicodeNormalization;

#[test]
fn ordinary_names_pass() {
    for name in [
        "Chapter 1",
        "Part 1",
        "Café",
        "日本語",
        "a.b",
        "Untitled 2",
        "x (draft)",
        "semi;colon",
        "tilde~",
        "quote's",
        "a-b_c",
        " leading space",
        "CONSOLE",
        "COM10",
        "LPT0",
        "AUXILIARY",
    ] {
        assert_eq!(check_name(name), Ok(()), "{name:?}");
    }
}

#[test]
fn every_blocked_character_is_refused() {
    for ch in r#"\/:*?"<>|[]#^"#.chars() {
        for name in [format!("a{ch}b"), format!("{ch}ab"), format!("ab{ch}")] {
            assert_eq!(
                check_name(&name),
                Err(NameProblem::BlockedChar(ch)),
                "{name:?}"
            );
        }
    }
}

#[test]
fn control_characters_are_refused() {
    assert_eq!(check_name("a\tb"), Err(NameProblem::BlockedChar('\t')));
    assert_eq!(check_name("a\nb"), Err(NameProblem::BlockedChar('\n')));
    assert_eq!(
        check_name("a\u{7}b"),
        Err(NameProblem::BlockedChar('\u{7}'))
    );
}

#[test]
fn empty_name_is_refused() {
    assert_eq!(check_name(""), Err(NameProblem::Empty));
}

#[test]
fn a_leading_dot_is_refused() {
    assert_eq!(check_name(".hidden"), Err(NameProblem::LeadingDot));
    assert_eq!(check_name("."), Err(NameProblem::LeadingDot));
    assert_eq!(check_name(".."), Err(NameProblem::LeadingDot));
}

#[test]
fn a_trailing_space_or_period_is_refused() {
    assert_eq!(check_name("Chapter "), Err(NameProblem::TrailingSpace));
    assert_eq!(check_name(" "), Err(NameProblem::TrailingSpace));
    assert_eq!(check_name("Chapter."), Err(NameProblem::TrailingPeriod));
    assert_eq!(check_name("Chapter.."), Err(NameProblem::TrailingPeriod));
}

#[test]
fn windows_device_names_are_refused_with_or_without_extension_and_in_any_case() {
    let mut devices: Vec<String> = ["CON", "PRN", "AUX", "NUL"].map(String::from).to_vec();
    for n in 1..=9 {
        devices.push(format!("COM{n}"));
        devices.push(format!("LPT{n}"));
    }
    for device in devices {
        for name in [
            device.clone(),
            device.to_lowercase(),
            format!("{device}.md"),
            format!("{device}.tar.gz"),
            format!("{} .txt", device.to_lowercase()),
        ] {
            assert_eq!(check_name(&name), Err(NameProblem::DeviceName), "{name:?}");
        }
    }
}

#[test]
fn problems_convert_to_the_name_blocked_error() {
    assert_eq!(CoreError::from(NameProblem::Empty), CoreError::NameBlocked);
    assert!(!NameProblem::BlockedChar('?').to_string().is_empty());
}

#[test]
fn fold_ignores_case_and_normalization() {
    assert!(clashes("Chapter", "chapter"));
    assert!(clashes("Chapter", "CHAPTER"));
    assert!(clashes("Caf\u{e9}", "Cafe\u{301}"));
    assert!(clashes("CAF\u{c9}", "cafe\u{301}"));
    assert!(clashes("Stra\u{df}e", "STRASSE"));
    assert!(!clashes("Chapter 1", "Chapter 2"));
    assert!(!clashes("cafe", "caf\u{e9}"));
}

#[test]
fn find_clash_returns_the_existing_name() {
    let existing = ["Intro", "Chapter 1", "Notes"];
    assert_eq!(find_clash("CHAPTER 1", existing), Some("Chapter 1"));
    assert_eq!(find_clash("Chapter 2", existing), None);
}

#[test]
fn check_free_reports_name_taken() {
    assert_eq!(check_free("notes", ["Notes"]), Err(CoreError::NameTaken));
    assert_eq!(check_free("Other", ["Notes"]), Ok(()));
}

#[test]
fn a_document_may_not_take_its_parent_folders_name() {
    assert_eq!(
        check_document_name("Part 1", Some("Part 1")),
        Err(NameProblem::FolderText)
    );
    assert_eq!(
        check_document_name("part 1", Some("PART 1")),
        Err(NameProblem::FolderText)
    );
    assert_eq!(check_document_name("Part 2", Some("Part 1")), Ok(()));
}

#[test]
fn directly_inside_a_section_folder_the_folder_name_is_allowed() {
    assert_eq!(check_document_name("Manuscript", None), Ok(()));
}

#[test]
fn document_names_still_get_the_basic_checks() {
    assert_eq!(
        check_document_name("a?b", Some("Part 1")),
        Err(NameProblem::BlockedChar('?'))
    );
}

#[test]
fn a_folder_may_not_be_renamed_to_a_child_documents_name() {
    assert_eq!(
        check_folder_rename("Scene", ["Intro", "scene"]),
        Err(NameProblem::FolderText)
    );
    assert_eq!(check_folder_rename("Scenes", ["Intro", "scene"]), Ok(()));
    assert_eq!(
        check_folder_rename("a|b", ["Intro"]),
        Err(NameProblem::BlockedChar('|'))
    );
}

#[test]
fn untitled_counts_up_within_the_folder() {
    assert_eq!(untitled([] as [&str; 0]), "Untitled");
    assert_eq!(untitled(["Untitled"]), "Untitled 2");
    assert_eq!(untitled(["Untitled", "Untitled 2"]), "Untitled 3");
    assert_eq!(untitled(["Intro", "Untitled 2"]), "Untitled");
    assert_eq!(untitled(["UNTITLED", "untitled 2"]), "Untitled 3");
}

#[test]
fn unique_name_suffixes_any_base() {
    assert_eq!(unique_name("Chapter", ["Notes"]), "Chapter");
    assert_eq!(unique_name("Chapter", ["chapter"]), "Chapter 2");
    assert_eq!(
        unique_name("Chapter", ["Chapter", "Chapter 2", "Chapter 3"]),
        "Chapter 4"
    );
}

proptest! {
    #[test]
    fn fold_is_idempotent(s in "\\PC{0,40}") {
        let once = fold(&s);
        prop_assert_eq!(fold(&once), once);
    }

    #[test]
    // Letters, digits and spaces only: a case change can reorder stray combining marks that follow a
    // letter whose uppercase is longer (`ῲ` becomes `ῺΙ`), and no real file name looks like that.
    fn names_that_differ_only_in_case_clash(s in "[\\p{L}\\p{N} ._-]{0,40}") {
        prop_assert!(clashes(&s, &s.to_lowercase()));
        prop_assert!(clashes(&s, &s.to_uppercase()));
        prop_assert!(clashes(&s.to_lowercase(), &s.to_uppercase()));
    }

    #[test]
    fn names_that_differ_only_in_normalization_clash(s in "\\PC{0,40}") {
        let nfc: String = s.nfc().collect();
        let nfd: String = s.nfd().collect();
        prop_assert!(clashes(&nfc, &nfd));
        prop_assert!(clashes(&s, &nfd));
    }

    #[test]
    fn clash_is_symmetric(a in "\\PC{0,20}", b in "\\PC{0,20}") {
        prop_assert_eq!(clashes(&a, &b), clashes(&b, &a));
    }

    #[test]
    fn unique_name_never_clashes_with_what_exists(
        existing in proptest::collection::vec("(Untitled|untitled|UNTITLED)( [2-6])?", 0..8)
    ) {
        let name = untitled(existing.iter().map(String::as_str));
        prop_assert!(find_clash(&name, existing.iter().map(String::as_str)).is_none());
    }
}

#[test]
fn the_document_extension_is_found_case_blind_and_never_splits_a_character() {
    assert!(has_document_ext("Chapter.md"));
    assert!(has_document_ext("Chapter.MD"));
    assert!(has_document_ext("é.md"));
    assert!(!has_document_ext(".md"));
    assert!(!has_document_ext("Chapter"));
    assert!(!has_document_ext("éé.x"));
    assert_eq!(strip_document_ext("Chapter.md"), "Chapter");
    assert_eq!(strip_document_ext("éé.x"), "éé.x");
    assert_eq!(split_document_ext(".md"), Some(""));
    assert_eq!(split_document_ext("éé.x"), None);
}

proptest! {
    #[test]
    fn the_document_extension_helpers_never_panic(name in "\\PC{0,12}") {
        let stem = strip_document_ext(&name);
        prop_assert_eq!(has_document_ext(&name), stem.len() < name.len());
    }
}
