# 0001. Lazuli projects are Markdown folders, not .scriv bundles

Date: 2026-12-09. Status: accepted.

## Context

The scriv-spec describes Scrivener 3's `.scriv` format so an app can open and save Scrivener projects with no loss. A main goal of Lazuli is working alongside Obsidian, where notes are plain Markdown files in a vault. A `.scriv` bundle stores text as RTF inside UUID-named folders, which Obsidian cannot read or link to.

## Decision

A Lazuli project is a folder of Markdown files with YAML frontmatter, with folders that mirror the binder. Binder order and any data only Lazuli uses live in a hidden `.lazuli/` folder. The folder can sit inside an Obsidian vault. Scrivener projects come in through a one-way importer that converts `.scriv` into this format. Lazuli does not write `.scriv`.

## Consequences

- The scriv-spec becomes a feature and behaviour reference, plus the description of what the importer reads. Its round-trip rules apply only to reading.
- Rich features that Markdown lacks (comments, coloured highlights, named styles) need a syntax. Obsidian's flavour comes first, then small documented Lazuli extensions.
- Obsidian may edit the same files while Lazuli has them open, so the core must detect outside changes and must not rewrite lines it did not change.
- Writers can use git, sync tools and any text editor on their manuscript.
