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

- [ ] `document_open` sets the base from disk each time, also when returning to a cached Document.
- [ ] `document_save` writes through `atomic`, then fsyncs, and moves the base only on success; a failed write leaves the base unchanged.
- [ ] **Done test:** the CLI opens, edits one line and saves a CRLF-with-BOM chapter, and a byte diff against the original shows only that line changed.
