//! Splits a Document's frontmatter block from its body. It only reads; the core never writes frontmatter in v0.1.0.

/// A Document's text cut at the end of its frontmatter block.
///
/// `head` and `body` always join back to the input.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Split<'a> {
    /// The whole block with both `---` lines and their line endings. Empty when there is no block.
    pub head: &'a str,
    /// The lines between the two `---` lines. Empty when there is no block.
    pub yaml: &'a str,
    /// Everything after the closing `---` line. The whole input when there is no block.
    pub body: &'a str,
}

impl Split<'_> {
    pub fn has_block(&self) -> bool {
        !self.head.is_empty()
    }
}

/// Splits `text` (already free of a byte order mark) into frontmatter and body.
///
/// The block must open with a `---` line on the very first line and close with a later `---` line. Both
/// fences are exactly three dashes, with `\n` or `\r\n` after them (the closing one may end the file).
/// An unclosed block is not a block.
pub fn split(text: &str) -> Split<'_> {
    let none = Split {
        head: "",
        yaml: "",
        body: text,
    };
    let Some(yaml_start) = fence_end(text, 0) else {
        return none;
    };
    let mut pos = yaml_start;
    while pos < text.len() {
        if let Some(after) = fence_end(text, pos) {
            return Split {
                head: &text[..after],
                yaml: &text[yaml_start..pos],
                body: &text[after..],
            };
        }
        pos = next_line(text, pos);
    }
    none
}

/// If the line at `pos` is exactly `---`, the offset just past its line ending.
fn fence_end(text: &str, pos: usize) -> Option<usize> {
    let rest = &text[pos..];
    let after = rest.strip_prefix("---")?;
    if after.is_empty() {
        Some(text.len())
    } else if after.starts_with('\n') {
        Some(pos + 4)
    } else if after.starts_with("\r\n") {
        Some(pos + 5)
    } else {
        None
    }
}

fn next_line(text: &str, pos: usize) -> usize {
    match text[pos..].find('\n') {
        Some(i) => pos + i + 1,
        None => text.len(),
    }
}
