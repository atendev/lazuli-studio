//! Links between Documents: resolve them and rewrite them when Documents are renamed or moved.
//!
//! The rules are in `docs/markdown-dialect.md`, "Links between Documents" and "Rename and move". A
//! [`LinkIndex`] holds the Project-relative paths of the Documents (`Manuscript/Part 1/Chapter 1.md`)
//! and resolves a link target against them: an exact full path first, then a unique file name or path
//! ending, then the shortest path (first in code-point order) with the ambiguity flag. Names compare
//! with [`names::fold`], so case and Unicode form never matter.
//!
//! [`rewrite_links`] takes the text of one Document and two indexes over the same Documents, positions
//! matching: before the change and after it. A link that resolved to a Document and no longer resolves
//! to the same one is rewritten to that Document's shortest unique path ending. Any other byte of the
//! text, and any link that still resolves the same, is left as written.

use crate::names;
use std::collections::HashMap;
use std::ops::Range;

/// Where a link target resolved.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Resolution {
    /// Nothing matches. A missing link is shown as such and kept.
    Missing,
    /// `doc` is the position in the index. `ambiguous` is set when more than one Document matched and
    /// the shortest path won.
    Found { doc: usize, ambiguous: bool },
}

#[derive(Debug, Clone)]
struct Entry {
    /// Original path segments, the last one without the `.md`.
    segs: Vec<String>,
    folded: Vec<String>,
    path: String,
}

/// The Documents a link can reach.
#[derive(Debug, Clone, Default)]
pub struct LinkIndex {
    entries: Vec<Entry>,
    by_name: HashMap<String, Vec<usize>>,
}

fn strip_md(s: &str) -> (&str, bool) {
    match s.len().checked_sub(3) {
        Some(at) if s.is_char_boundary(at) && s[at..].eq_ignore_ascii_case(".md") => {
            (&s[..at], true)
        }
        _ => (s, false),
    }
}

impl LinkIndex {
    /// An index over `paths`, each a Project-relative path ending in `.md`, with `/` separators.
    pub fn new(paths: &[String]) -> LinkIndex {
        let mut index = LinkIndex::default();
        for (i, path) in paths.iter().enumerate() {
            let (stem, _) = strip_md(path);
            let segs: Vec<String> = stem.split('/').map(str::to_string).collect();
            let folded: Vec<String> = segs.iter().map(|s| names::fold(s)).collect();
            if let Some(last) = folded.last() {
                index.by_name.entry(last.clone()).or_default().push(i);
            }
            index.entries.push(Entry {
                segs,
                folded,
                path: path.clone(),
            });
        }
        index
    }

    pub fn len(&self) -> usize {
        self.entries.len()
    }

    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    /// Resolves a link target (the part before any `#` or `|`, with or without `.md`).
    pub fn resolve(&self, target: &str) -> Resolution {
        let (stem, had_md) = strip_md(target.trim());
        match self.resolve_stem(stem) {
            Resolution::Missing if had_md => self.resolve_stem(target.trim()),
            found => found,
        }
    }

    fn resolve_stem(&self, stem: &str) -> Resolution {
        let wanted: Vec<String> = stem
            .split('/')
            .filter(|s| !s.is_empty())
            .map(names::fold)
            .collect();
        let Some(last) = wanted.last() else {
            return Resolution::Missing;
        };
        let Some(named) = self.by_name.get(last) else {
            return Resolution::Missing;
        };
        if let Some(&exact) = named.iter().find(|&&i| self.entries[i].folded == wanted) {
            return Resolution::Found {
                doc: exact,
                ambiguous: false,
            };
        }
        let matches: Vec<usize> = named
            .iter()
            .copied()
            .filter(|&i| self.entries[i].folded.ends_with(&wanted))
            .collect();
        match matches.as_slice() {
            [] => Resolution::Missing,
            [only] => Resolution::Found {
                doc: *only,
                ambiguous: false,
            },
            _ => {
                let best = matches
                    .iter()
                    .copied()
                    .min_by(|&a, &b| {
                        let (a, b) = (&self.entries[a], &self.entries[b]);
                        a.segs
                            .len()
                            .cmp(&b.segs.len())
                            .then_with(|| a.path.cmp(&b.path))
                    })
                    .unwrap_or(matches[0]);
                Resolution::Found {
                    doc: best,
                    ambiguous: true,
                }
            }
        }
    }

    /// The link text Lazuli writes for Document `doc`: its name, or the shortest path ending that is
    /// unique in the Project, or the full path. No `.md`.
    pub fn shortest(&self, doc: usize) -> String {
        let segs = &self.entries[doc].segs;
        for take in 1..segs.len() {
            let candidate = segs[segs.len() - take..].join("/");
            if self.resolve_stem(&candidate)
                == (Resolution::Found {
                    doc,
                    ambiguous: false,
                })
            {
                return candidate;
            }
        }
        segs.join("/")
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Style {
    Wiki,
    Markdown { angle: bool },
}

/// A link target found in a text: the byte range to replace and the decoded target.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Hit {
    pub range: Range<usize>,
    pub target: String,
    style: Style,
}

fn percent_decode(raw: &str) -> Option<String> {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let pair = raw.get(i + 1..i + 3)?;
            out.push(u8::from_str_radix(pair, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

fn percent_encode(path: &str, angle: bool) -> String {
    let mut out = String::with_capacity(path.len());
    for c in path.chars() {
        match c {
            ' ' if !angle => out.push_str("%20"),
            '%' => out.push_str("%25"),
            '(' if !angle => out.push_str("%28"),
            ')' if !angle => out.push_str("%29"),
            '<' => out.push_str("%3C"),
            '>' => out.push_str("%3E"),
            '#' => out.push_str("%23"),
            _ => out.push(c),
        }
    }
    out
}

fn has_scheme(dest: &str) -> bool {
    if dest.starts_with("//") {
        return true;
    }
    let mut chars = dest.chars();
    match chars.next() {
        Some(c) if c.is_ascii_alphabetic() => {}
        _ => return false,
    }
    for c in chars {
        match c {
            ':' => return true,
            c if c.is_ascii_alphanumeric() || c == '+' || c == '.' || c == '-' => {}
            _ => return false,
        }
    }
    false
}

/// A wikilink or embed whose `[[` is at `open` in `line`. Returns the hit and where scanning goes on.
fn wiki_at(line: &str, base: usize, open: usize) -> Option<(Option<Hit>, usize)> {
    let inner_start = open + 2;
    let close = line[inner_start..].find("]]")? + inner_start;
    let inner = &line[inner_start..close];
    let next = close + 2;
    if inner.contains("[[") {
        return None;
    }
    let target_end = inner.find(['#', '|']).unwrap_or(inner.len());
    let raw = &inner[..target_end];
    let raw = raw.strip_suffix('\\').unwrap_or(raw);
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Some((None, next));
    }
    let lead = raw.len() - raw.trim_start().len();
    let start = base + inner_start + lead;
    Some((
        Some(Hit {
            range: start..start + trimmed.len(),
            target: trimmed.to_string(),
            style: Style::Wiki,
        }),
        next,
    ))
}

/// A Markdown link whose `[` is at `open` in `line`.
fn markdown_at(line: &str, base: usize, open: usize) -> Option<(Option<Hit>, usize)> {
    let bytes = line.as_bytes();
    let mut depth = 0usize;
    let mut i = open;
    let close = loop {
        match *bytes.get(i)? {
            b'\\' => i += 1,
            b'[' => depth += 1,
            b']' => {
                depth -= 1;
                if depth == 0 {
                    break i;
                }
            }
            _ => {}
        }
        i += 1;
    };
    if bytes.get(close + 1) != Some(&b'(') {
        return None;
    }
    let mut pos = close + 2;
    while matches!(bytes.get(pos), Some(b' ' | b'\t')) {
        pos += 1;
    }
    let (dest_start, dest_end, angle, after) = if bytes.get(pos) == Some(&b'<') {
        let end = line[pos + 1..].find('>')? + pos + 1;
        (pos + 1, end, true, end + 1)
    } else {
        let mut depth = 0usize;
        let mut end = pos;
        while let Some(&b) = bytes.get(end) {
            match b {
                b'\\' => end += 1,
                b'(' => depth += 1,
                b')' => {
                    if depth == 0 {
                        break;
                    }
                    depth -= 1;
                }
                b' ' | b'\t' => break,
                _ => {}
            }
            end += 1;
        }
        (pos, end.min(bytes.len()), false, end.min(bytes.len()))
    };
    let tail = &line[after..];
    let closes = tail.trim_start().starts_with(')')
        || (tail.trim_start().starts_with(['"', '\'']) && tail.contains(')'));
    if !closes {
        return None;
    }
    let raw = &line[dest_start..dest_end];
    let path_end = raw.find('#').unwrap_or(raw.len());
    let raw_path = &raw[..path_end];
    let next = after;
    if raw_path.is_empty() || has_scheme(raw_path) {
        return Some((None, next));
    }
    let Some(target) = percent_decode(raw_path) else {
        return Some((None, next));
    };
    let start = base + dest_start;
    Some((
        Some(Hit {
            range: start..start + raw_path.len(),
            target,
            style: Style::Markdown { angle },
        }),
        next,
    ))
}

/// Every link target in `text` that could name a Document, outside fenced code and code spans.
pub fn find_links(text: &str) -> Vec<Hit> {
    let mut hits = Vec::new();
    let mut fence: Option<(u8, usize)> = None;
    let mut offset = 0;
    for line in text.split_inclusive('\n') {
        let base = offset;
        offset += line.len();
        let trimmed = line.trim_start_matches([' ', '\t']);
        let marker = trimmed.bytes().next().filter(|b| matches!(b, b'`' | b'~'));
        if let Some(c) = marker {
            let run = trimmed.bytes().take_while(|&b| b == c).count();
            if run >= 3 {
                match fence {
                    None => {
                        fence = Some((c, run));
                        continue;
                    }
                    Some((open_c, open_run))
                        if open_c == c && run >= open_run && trimmed[run..].trim().is_empty() =>
                    {
                        fence = None;
                        continue;
                    }
                    _ => {}
                }
            }
        }
        if fence.is_some() {
            continue;
        }
        scan_line(line, base, &mut hits);
    }
    hits
}

fn scan_line(line: &str, base: usize, hits: &mut Vec<Hit>) {
    let bytes = line.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'\\' => i += 2,
            b'`' => {
                let run = bytes[i..].iter().take_while(|&&b| b == b'`').count();
                let mut j = i + run;
                let mut closed = None;
                while j < bytes.len() {
                    if bytes[j] == b'`' {
                        let r = bytes[j..].iter().take_while(|&&b| b == b'`').count();
                        if r == run {
                            closed = Some(j + r);
                            break;
                        }
                        j += r;
                    } else {
                        j += 1;
                    }
                }
                i = closed.unwrap_or(i + run);
            }
            b'[' => {
                let attempt = if bytes.get(i + 1) == Some(&b'[') {
                    wiki_at(line, base, i).or_else(|| markdown_at(line, base, i))
                } else {
                    markdown_at(line, base, i)
                };
                match attempt {
                    Some((hit, next)) => {
                        hits.extend(hit);
                        i = next;
                    }
                    None => i += 1,
                }
            }
            _ => i += 1,
        }
    }
}

/// Rewrites the links in `text` that no longer reach the Document they reached.
///
/// `old` and `new` index the same Documents in the same order, before and after the change. Returns
/// `None` when no link needs a new target.
pub fn rewrite_links(text: &str, old: &LinkIndex, new: &LinkIndex) -> Option<String> {
    let mut edits: Vec<(Range<usize>, String)> = Vec::new();
    for hit in find_links(text) {
        let Resolution::Found {
            doc,
            ambiguous: was_ambiguous,
        } = old.resolve(&hit.target)
        else {
            continue;
        };
        let still = matches!(
            new.resolve(&hit.target),
            Resolution::Found { doc: d, ambiguous } if d == doc && (!ambiguous || was_ambiguous)
        );
        if still {
            continue;
        }
        let (_, with_md) = strip_md(&hit.target);
        let mut target = new.shortest(doc);
        if with_md {
            target.push_str(".md");
        }
        let written = match hit.style {
            Style::Wiki => target,
            Style::Markdown { angle } => percent_encode(&target, angle),
        };
        if text[hit.range.clone()] != written {
            edits.push((hit.range, written));
        }
    }
    if edits.is_empty() {
        return None;
    }
    let mut out = String::with_capacity(text.len());
    let mut at = 0;
    for (range, written) in edits {
        out.push_str(&text[at..range.start]);
        out.push_str(&written);
        at = range.end;
    }
    out.push_str(&text[at..]);
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn index(paths: &[&str]) -> LinkIndex {
        LinkIndex::new(&paths.iter().map(|p| p.to_string()).collect::<Vec<_>>())
    }

    fn found(doc: usize, ambiguous: bool) -> Resolution {
        Resolution::Found { doc, ambiguous }
    }

    #[test]
    fn a_full_path_beats_a_deeper_path_ending() {
        let idx = index(&["A/B.md", "X/A/B.md"]);
        assert_eq!(idx.resolve("A/B"), found(0, false));
        assert_eq!(idx.resolve("X/A/B"), found(1, false));
        assert_eq!(idx.resolve("B"), found(0, true));
        assert_eq!(idx.shortest(0), "A/B");
        assert_eq!(idx.shortest(1), "X/A/B");
    }

    #[test]
    fn a_unique_name_or_ending_resolves() {
        let idx = index(&[
            "Manuscript/Part 1/Chapter 1.md",
            "Manuscript/Part 2/Chapter 1.md",
        ]);
        assert_eq!(idx.resolve("Part 2/Chapter 1"), found(1, false));
        assert_eq!(idx.resolve("chapter 1"), found(0, true));
        assert_eq!(idx.resolve("Nope"), Resolution::Missing);
        assert_eq!(idx.shortest(1), "Part 2/Chapter 1");
    }

    #[test]
    fn names_compare_with_the_core_fold() {
        let idx = index(&["Manuscript/Café.md"]);
        assert_eq!(idx.resolve("CAFE\u{301}"), found(0, false));
        assert_eq!(idx.resolve("Café.md"), found(0, false));
    }

    #[test]
    fn markdown_links_use_percent_paths_and_keep_the_rest() {
        let old = index(&["Manuscript/Chapter 1.md", "Manuscript/Other.md"]);
        let new = index(&["Manuscript/Opening.md", "Manuscript/Other.md"]);
        let text = "see [the start](Chapter%201.md#top) and [x](Other.md) and [web](https://a.b/Chapter%201.md)\n";
        assert_eq!(
            rewrite_links(text, &old, &new).unwrap(),
            "see [the start](Opening.md#top) and [x](Other.md) and [web](https://a.b/Chapter%201.md)\n"
        );
    }

    #[test]
    fn wikilinks_and_embeds_keep_heading_block_and_alias() {
        let old = index(&["Manuscript/Chapter 1.md"]);
        let new = index(&["Manuscript/Opening.md"]);
        let text =
            "[[Chapter 1#H]] ![[Chapter 1#^abc|big]] [[Chapter 1|the start]] [[Chapter 1.md]]\n";
        assert_eq!(
            rewrite_links(text, &old, &new).unwrap(),
            "[[Opening#H]] ![[Opening#^abc|big]] [[Opening|the start]] [[Opening.md]]\n"
        );
    }

    #[test]
    fn code_is_not_touched_and_unrelated_text_is_byte_identical() {
        let old = index(&["Manuscript/A.md"]);
        let new = index(&["Manuscript/B.md"]);
        let text = "\u{feff}`[[A]]` x\r\n```\r\n[[A]]\r\n```\r\n[[A]]\r\n";
        assert_eq!(
            rewrite_links(text, &old, &new).unwrap(),
            "\u{feff}`[[A]]` x\r\n```\r\n[[A]]\r\n```\r\n[[B]]\r\n"
        );
        assert_eq!(rewrite_links("nothing [[Z]] here\n", &old, &new), None);
    }

    #[test]
    fn a_clash_rewrites_the_other_documents_links_to_their_shortest_ending() {
        let old = index(&[
            "Manuscript/Part 1/Chapter 1.md",
            "Manuscript/Part 2/Opening.md",
        ]);
        let new = index(&[
            "Manuscript/Part 1/Chapter 1.md",
            "Manuscript/Part 2/Chapter 1.md",
        ]);
        let text = "[[Chapter 1]] [[Opening]]\n";
        assert_eq!(
            rewrite_links(text, &old, &new).unwrap(),
            "[[Part 1/Chapter 1]] [[Part 2/Chapter 1]]\n"
        );
    }

    #[test]
    fn a_link_that_still_resolves_the_same_is_left_as_written() {
        let old = index(&["Manuscript/Part 1/A.md"]);
        let new = index(&["Manuscript/Part 2/A.md"]);
        assert_eq!(
            rewrite_links("[[A]] [[Part 1/A]]\n", &old, &new).unwrap(),
            "[[A]] [[A]]\n"
        );
    }
}
