---
type: task
blocked_by: ["005"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T05:00:00Z
---

## Question

Build `document`: open, the encoding envelope, save with a base hash, `save_copy`, and the CLI `cat` and `save` commands.

## Decisions used

- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Who holds the text (base and hash), Encoding envelope, What a save does (steps 1 to 3 here, 4 and 5 in ticket 008), the `document_open`, `document_save`, `document_close` and `save_copy` commands, the 16 MB and UTF-8 limits.
- [Project format](../../alpha-planning/tickets/004-project-format.md): Writes, New files Lazuli writes.

## Tests

- Test-first. Save results: Saved when the disk hash equals the base, Unchanged when the disk already holds the text, Missing when the file is gone. The merge branch returns a stub `Conflict` here and is replaced in ticket 008.
- Encoding proptest: for any bytes made of a BOM option, text and uniform CRLF or LF, `open` then `save` of the unedited text is byte-identical. A file with a lone CR or mixed endings opens as LF and is written only after an edit, with its most common ending. The core never adds or removes a final newline.
- A non-UTF-8 file or one over 16 MB returns `NotText` and is never written.
- assert_cmd: `lazuli cat` and `lazuli save` on CRLF, BOM and mixed-ending fixtures (the CLI tests the architecture names).
- proptest: an unedited save is byte-identical for any valid UTF-8 text.

## Done when

- [x] `document_open` sets the base from disk each time, also when returning to a cached Document.
- [x] `document_save` writes through `atomic`, then fsyncs, and moves the base only on success; a failed write leaves the base unchanged.
- [x] **Done test:** the CLI opens, edits one line and saves a CRLF-with-BOM chapter, and a byte diff against the original shows only that line changed.

## Answer

`document` is in `lazuli-core` and the CLI has `cat` and `save`. `Project::document_open` reads the file, sets the base (hash, BOM, line ending) from disk every time and returns LF text. `document_save` writes through `atomic::write` and moves the base only after the write succeeds. Results are Saved, Unchanged, Missing and a stub Conflict (the `Merged` variant exists for ticket 008). Text that already equals the disk text writes nothing, so an unedited mixed-ending file is never rewritten. Mixed files are written after an edit with their most common ending. Files that are not UTF-8 or are over 16 MB are `NotText` and never written. `save_copy` writes with the open Document's envelope. The Done test passes: a CRLF+BOM chapter with one edited line differs from the original only in that line. Report: [007 report](../assets/007-core-document-save-report.md). Audit: single seat (Gemini quota out, Copilot credits low), approved in round 2 with 9.

Timing: wall 8m, active 8m, user 0s, wait 0s, blocked 0s | implement 5m, audit 1m (2 rounds), fix 37s | tools 30 (5 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 133k | cost $1.28 sonnet-5-5 + $0.02 haiku-5-5
