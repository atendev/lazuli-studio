# Link fixtures

Shared by the core (`crates/lazuli-core/tests/links_fixtures.rs`) and, in ticket 019, the UI parity test.

- `resolution.json`: a list of cases. Each has the Documents of a Project (`docs`, Project-relative paths) and links with the Document each resolves to (`null` when missing) and whether the match is ambiguous. Rules: `docs/markdown-dialect.md`, "Links between Documents".
- `rewrite/<case>/`: `case.json` lists every Document as `{from, to}` (the same path when it does not move), `input.md` is a Document's text, `expected.md` is its text after the change. Compare bytes. `expected.md` equals `input.md` when no link changes.
- `novel/`: a hand-written Project of 20 Documents with links of every form. Tests copy it and never write to it.
