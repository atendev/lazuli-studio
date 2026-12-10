//! Three-way line merge for a save that finds the disk changed outside Lazuli.
//!
//! `merge3(base, mine, theirs)` merges the editor text (`mine`) and the disk text (`theirs`) over their
//! common ancestor, the text the editor was last in step with. The frontmatter block is one hunk, so an
//! Obsidian Properties edit, which rewrites the whole block, never overlaps a body edit. Rules:
//! `docs/core-architecture.md`, "What a save does".
//!
//! Texts use `\n` line breaks. A line includes its `\n`, so a missing final newline belongs to the last line.
//!
//! Two changes conflict when their line ranges in the base overlap, when both insert at the same place with
//! different lines, or when an insertion lands strictly inside a changed range. Changes on neighbouring
//! lines, and an insertion right before or after a changed range, merge. Identical changes merge once.

use crate::frontmatter;
use similar::{capture_diff_slices, Algorithm, DiffOp};

/// The result of a three-way merge.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Merge {
    /// Both sides' changes fit together; this is the merged text.
    Clean(String),
    /// Some change overlaps one from the other side.
    Conflict,
}

/// Merges `mine` and `theirs` over `base`.
pub fn merge3(base: &str, mine: &str, theirs: &str) -> Merge {
    if mine == theirs || theirs == base {
        return Merge::Clean(mine.to_string());
    }
    if mine == base {
        return Merge::Clean(theirs.to_string());
    }
    let (base_fm, mine_fm, theirs_fm) = (
        frontmatter::split(base),
        frontmatter::split(mine),
        frontmatter::split(theirs),
    );
    let Some(head) = pick_head(base_fm.head, mine_fm.head, theirs_fm.head) else {
        return Merge::Conflict;
    };
    match merge_lines(base_fm.body, mine_fm.body, theirs_fm.body) {
        Some(body) if head.is_empty() || head.ends_with('\n') || body.is_empty() => {
            Merge::Clean(format!("{head}{body}"))
        }
        _ => Merge::Conflict,
    }
}

/// The frontmatter block is one hunk: the side that changed it wins, and two different changes conflict.
fn pick_head<'a>(base: &'a str, mine: &'a str, theirs: &'a str) -> Option<&'a str> {
    if mine == theirs || theirs == base {
        Some(mine)
    } else if mine == base {
        Some(theirs)
    } else {
        None
    }
}

/// One side's change: the base lines `start..end` are replaced by `lines`. An insertion has `start == end`.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Change<'a> {
    start: usize,
    end: usize,
    lines: Vec<&'a str>,
}

impl Change<'_> {
    fn is_insertion(&self) -> bool {
        self.start == self.end
    }
}

fn changes<'a>(base: &[&str], side: &[&'a str]) -> Vec<Change<'a>> {
    let mut out: Vec<Change<'a>> = Vec::new();
    for op in capture_diff_slices(Algorithm::Myers, base, side) {
        let (start, end, new_start, new_end) = match op {
            DiffOp::Equal { .. } => continue,
            DiffOp::Delete {
                old_index,
                old_len,
                new_index,
            } => (old_index, old_index + old_len, new_index, new_index),
            DiffOp::Insert {
                old_index,
                new_index,
                new_len,
            } => (old_index, old_index, new_index, new_index + new_len),
            DiffOp::Replace {
                old_index,
                old_len,
                new_index,
                new_len,
            } => (
                old_index,
                old_index + old_len,
                new_index,
                new_index + new_len,
            ),
        };
        match out.last_mut() {
            Some(last) if last.end == start => {
                last.end = end;
                last.lines.extend_from_slice(&side[new_start..new_end]);
            }
            _ => out.push(Change {
                start,
                end,
                lines: side[new_start..new_end].to_vec(),
            }),
        }
    }
    out
}

fn conflict(a: &Change, b: &Change) -> bool {
    match (a.is_insertion(), b.is_insertion()) {
        (true, true) => a.start == b.start && a.lines != b.lines,
        (true, false) => b.start < a.start && a.start < b.end,
        (false, true) => a.start < b.start && b.start < a.end,
        (false, false) => a.start < b.end && b.start < a.end,
    }
}

fn lines(text: &str) -> Vec<&str> {
    text.split_inclusive('\n').collect()
}

/// The merged body, or `None` when changes overlap.
fn merge_lines(base: &str, mine: &str, theirs: &str) -> Option<String> {
    if mine == theirs || theirs == base {
        return Some(mine.to_string());
    }
    if mine == base {
        return Some(theirs.to_string());
    }
    let (base, mine, theirs) = (lines(base), lines(mine), lines(theirs));
    let mine_changes = changes(&base, &mine);
    let theirs_changes = changes(&base, &theirs);
    let (mut i, mut j) = (0, 0);
    let mut pos = 0;
    let mut out = String::new();
    let emit = |change: &Change, pos: &mut usize, out: &mut String| -> bool {
        let pieces = base[*pos..change.start].iter().chain(change.lines.iter());
        for piece in pieces {
            if !out.is_empty() && !out.ends_with('\n') {
                return false;
            }
            out.push_str(piece);
        }
        *pos = change.end;
        true
    };
    loop {
        let change = match (mine_changes.get(i), theirs_changes.get(j)) {
            (None, None) => break,
            (Some(a), None) => {
                i += 1;
                a
            }
            (None, Some(b)) => {
                j += 1;
                b
            }
            (Some(a), Some(b)) => {
                if a == b {
                    i += 1;
                    j += 1;
                    a
                } else if conflict(a, b) {
                    return None;
                } else if (a.start, !a.is_insertion()) <= (b.start, !b.is_insertion()) {
                    i += 1;
                    a
                } else {
                    j += 1;
                    b
                }
            }
        };
        if !emit(change, &mut pos, &mut out) {
            return None;
        }
    }
    for line in &base[pos..] {
        if !out.is_empty() && !out.ends_with('\n') {
            return None;
        }
        out.push_str(line);
    }
    Some(out)
}
