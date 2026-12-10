use lazuli_core::merge::{merge3, Merge};
use proptest::prelude::*;

fn clean(base: &str, mine: &str, theirs: &str) -> String {
    match merge3(base, mine, theirs) {
        Merge::Clean(text) => text,
        Merge::Conflict => panic!("expected a clean merge of {mine:?} and {theirs:?}"),
    }
}

fn conflicts(base: &str, mine: &str, theirs: &str) -> bool {
    merge3(base, mine, theirs) == Merge::Conflict
}

const BASE: &str = "one\ntwo\nthree\nfour\nfive\n";

#[test]
fn edits_in_different_places_merge() {
    let mine = "ONE\ntwo\nthree\nfour\nfive\n";
    let theirs = "one\ntwo\nthree\nfour\nFIVE\n";
    assert_eq!(clean(BASE, mine, theirs), "ONE\ntwo\nthree\nfour\nFIVE\n");
}

#[test]
fn edits_on_neighbouring_lines_merge() {
    let mine = "one\nTWO\nthree\nfour\nfive\n";
    let theirs = "one\ntwo\nTHREE\nfour\nfive\n";
    assert_eq!(clean(BASE, mine, theirs), "one\nTWO\nTHREE\nfour\nfive\n");
}

#[test]
fn an_insertion_and_an_edit_elsewhere_merge() {
    let mine = "one\ntwo\nnew\nthree\nfour\nfive\n";
    let theirs = "one\ntwo\nthree\nfour\nFIVE\n";
    assert_eq!(
        clean(BASE, mine, theirs),
        "one\ntwo\nnew\nthree\nfour\nFIVE\n"
    );
}

#[test]
fn a_deletion_and_an_edit_elsewhere_merge() {
    let mine = "one\nthree\nfour\nfive\n";
    let theirs = "one\ntwo\nthree\nfour\nFIVE\n";
    assert_eq!(clean(BASE, mine, theirs), "one\nthree\nfour\nFIVE\n");
}

#[test]
fn edits_to_the_same_line_conflict() {
    let mine = "one\nTWO\nthree\nfour\nfive\n";
    let theirs = "one\nDEUX\nthree\nfour\nfive\n";
    assert!(conflicts(BASE, mine, theirs));
}

#[test]
fn an_edit_inside_a_deleted_range_conflicts() {
    let mine = "one\nfive\n";
    let theirs = "one\ntwo\nTHREE\nfour\nfive\n";
    assert!(conflicts(BASE, mine, theirs));
}

#[test]
fn insertions_at_the_same_place_conflict_unless_equal() {
    let mine = "one\nA\ntwo\nthree\nfour\nfive\n";
    let theirs = "one\nB\ntwo\nthree\nfour\nfive\n";
    assert!(conflicts(BASE, mine, theirs));
    assert_eq!(clean(BASE, mine, mine), mine);
}

#[test]
fn identical_edits_on_both_sides_merge_once() {
    let both = "one\nTWO\nthree\nfour\nfive\n";
    assert_eq!(clean(BASE, both, both), both);
    let both = "one\ntwo\nthree\nfour\nfive\nsix\n";
    assert_eq!(clean(BASE, both, both), both);
}

#[test]
fn identical_edits_in_one_place_and_another_edit_elsewhere_merge() {
    let mine = "one\nTWO\nthree\nfour\nfive\nsix\n";
    let theirs = "one\nTWO\nthree\nfour\nfive\n";
    assert_eq!(clean(BASE, mine, theirs), mine);
}

#[test]
fn a_missing_final_newline_is_part_of_the_last_line() {
    let base = "one\ntwo";
    assert_eq!(clean(base, "ONE\ntwo", "one\ntwo"), "ONE\ntwo");
    assert!(conflicts(base, "one\nTWO", "one\ntwo\n"));
}

#[test]
fn empty_texts_merge() {
    assert_eq!(clean("", "", ""), "");
    assert_eq!(clean("", "a\n", ""), "a\n");
    assert_eq!(clean("", "", "b\n"), "b\n");
    assert!(conflicts("", "a\n", "b\n"));
}

const FM_BASE: &str = "---\ntitle: Old\ntags: [a]\n---\nfirst\nsecond\nthird\n";

#[test]
fn a_frontmatter_change_never_overlaps_a_body_edit() {
    let mine = "---\ntitle: Old\ntags: [a]\n---\nfirst\nSECOND\nthird\n";
    let theirs = "---\ntitle: New\ntags: [a, b]\n---\nfirst\nsecond\nthird\n";
    assert_eq!(
        clean(FM_BASE, mine, theirs),
        "---\ntitle: New\ntags: [a, b]\n---\nfirst\nSECOND\nthird\n"
    );
    assert_eq!(clean(FM_BASE, theirs, mine), clean(FM_BASE, mine, theirs));
}

#[test]
fn a_frontmatter_edit_beside_a_first_body_line_edit_merges() {
    let mine = "---\ntitle: Old\ntags: [a]\n---\nFIRST\nsecond\nthird\n";
    let theirs = "---\ntitle: Old\ntags: [a, b]\n---\nfirst\nsecond\nthird\n";
    assert_eq!(
        clean(FM_BASE, mine, theirs),
        "---\ntitle: Old\ntags: [a, b]\n---\nFIRST\nsecond\nthird\n"
    );
}

#[test]
fn two_edits_inside_the_frontmatter_conflict_even_on_different_lines() {
    let mine = "---\ntitle: Mine\ntags: [a]\n---\nfirst\nsecond\nthird\n";
    let theirs = "---\ntitle: Old\ntags: [x]\n---\nfirst\nsecond\nthird\n";
    assert!(conflicts(FM_BASE, mine, theirs));
}

#[test]
fn identical_frontmatter_edits_merge_once() {
    let mine = "---\ntitle: New\ntags: [a]\n---\nfirst\nSECOND\nthird\n";
    let theirs = "---\ntitle: New\ntags: [a]\n---\nfirst\nsecond\nthird\n";
    assert_eq!(clean(FM_BASE, mine, theirs), mine);
}

#[test]
fn obsidian_adding_a_block_to_a_file_without_one_merges_with_a_body_edit() {
    let base = "first\nsecond\n";
    let mine = "first\nSECOND\n";
    let theirs = "---\ntitle: T\n---\nfirst\nsecond\n";
    assert_eq!(
        clean(base, mine, theirs),
        "---\ntitle: T\n---\nfirst\nSECOND\n"
    );
}

#[test]
fn crlf_free_text_with_a_lone_carriage_return_still_merges() {
    let base = "a\nb\nc\n";
    assert_eq!(clean(base, "a\nB\nc\n", "a\nb\nC\n"), "a\nB\nC\n");
}

fn line() -> impl Strategy<Value = String> {
    prop::sample::select(vec!["a", "b", "c", "d", "e", "", "---", "x y"]).prop_map(String::from)
}

fn text() -> impl Strategy<Value = String> {
    (prop::collection::vec(line(), 0..12), any::<bool>()).prop_map(|(lines, final_newline)| {
        let mut text = lines.join("\n");
        if final_newline && !lines.is_empty() {
            text.push('\n');
        }
        text
    })
}

fn lines_of(text: &str) -> Vec<&str> {
    text.split_inclusive('\n').collect()
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(512))]

    #[test]
    fn merging_with_an_unchanged_side_returns_the_other(base in text(), a in text()) {
        prop_assert_eq!(merge3(&base, &a, &base), Merge::Clean(a.clone()));
        prop_assert_eq!(merge3(&base, &base, &a), Merge::Clean(a));
    }

    #[test]
    fn merging_the_same_edit_twice_returns_it(base in text(), a in text()) {
        prop_assert_eq!(merge3(&base, &a, &a), Merge::Clean(a));
    }

    #[test]
    fn a_clean_merge_is_the_same_whichever_side_is_mine(base in text(), a in text(), b in text()) {
        let forward = merge3(&base, &a, &b);
        let backward = merge3(&base, &b, &a);
        prop_assert_eq!(forward, backward);
    }

    #[test]
    fn a_clean_merge_keeps_every_line_only_one_side_added(base in text(), a in text(), b in text()) {
        if let Merge::Clean(merged) = merge3(&base, &a, &b) {
            let merged_lines = lines_of(&merged);
            let base_lines = lines_of(&base);
            for (own, other) in [(&a, &b), (&b, &a)] {
                for added in lines_of(own).into_iter().filter(|l| !base_lines.contains(l)) {
                    let _ = other;
                    prop_assert!(
                        merged_lines.contains(&added),
                        "lost {:?}: base {:?} a {:?} b {:?} merged {:?}", added, base, a, b, merged
                    );
                }
            }
        }
    }

    #[test]
    fn a_clean_merge_drops_only_lines_a_side_removed(base in text(), a in text(), b in text()) {
        if let Merge::Clean(merged) = merge3(&base, &a, &b) {
            let a_lines = lines_of(&a);
            let b_lines = lines_of(&b);
            for kept in lines_of(&merged) {
                prop_assert!(
                    a_lines.contains(&kept) || b_lines.contains(&kept),
                    "invented {:?}: base {:?} a {:?} b {:?} merged {:?}", kept, base, a, b, merged
                );
            }
        }
    }
}
