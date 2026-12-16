# Layout

## Spacing

The scale uses a 4px base, with a 2px step for tight icon and text gaps.

| Token | Value | Typical use |
|---|---|---|
| `--lz-space-1` | 2px | Icon to badge |
| `--lz-space-2` | 4px | Inside compact controls |
| `--lz-space-3` | 8px | Icon to label, gap between buttons |
| `--lz-space-4` | 12px | Panel side padding, menu item padding |
| `--lz-space-5` | 16px | Section padding inside panels |
| `--lz-space-6` | 24px | Dialog padding |
| `--lz-space-7` | 32px | Gap between dialog sections |
| `--lz-space-8` | 48px | Page top margin in the editor |
| `--lz-space-9` | 64px | Large empty state spacing |

## Radius

| Token | Value | Proposed (074) | Use |
|---|---|---|---|
| `--lz-radius-sm` | 4px | 6px | Badges, checkboxes, tree row highlight, menu items |
| `--lz-radius-md` | 6px | 8px | Buttons, inputs, selects, toasts, cards |
| `--lz-radius-lg` | 10px | 12px | Menus, popovers, dialogs |
| `--lz-radius-window` | none | 12px | The app window's corners when it is not maximised or full screen |
| `--lz-radius-full` | 999px | 999px | Pills, toggles |

**Proposal 074, awaiting approval.** The proposed values live in `tokens.css` under `[data-proposal="074"]`, and [preview/index.html](../preview/index.html) shows them beside v0.1.0. The app never sets that attribute, so it keeps the current values until the user approves and an app ticket moves the proposal into `:root`.

The step stays 2px between sizes so nested corners keep reading as one family. A menu is `lg` with a 6px inner padding and `sm` items: 6 + 6 = 12, so the item corners sit concentric with the menu's. A dialog is `lg` with 24px padding; at that distance the inner controls (`md`) read as separate objects, so they are not matched to it.

The manuscript page has no radius and no border. It is a column of text, not a card.

## Control sizes

| Token | Value | Use |
|---|---|---|
| `--lz-control-sm` | 24px | Toolbar icon buttons, inline actions |
| `--lz-control-md` | 28px | Default buttons and inputs |
| `--lz-control-lg` | 32px | Dialog primary actions, start screen. Proposal 074: every dialog and form field, and the buttons in a form row |
| `--lz-row-height` | 26px | Binder tree rows, list rows |

Proposal 074 adds form spacing: `--lz-input-height` (32px), `--lz-input-pad-x` (10px), `--lz-field-label-gap` (6px between a label and its field) and `--lz-field-stack-gap` (16px between fields).

These are pointer-first desktop sizes. If Lazuli ever ships on a tablet, add a touch density that raises every control to 44px.

## Window layout

The menus and window controls are Lazuli's own on Linux and Windows. macOS keeps its traffic lights and native menu bar (ADR 0004). The full design's view toggles and Compile button sit between the name and the controls.

```
┌──────────────────────────────────────────────────────────────┐
│ Title bar (38px): menus, project name, window controls       │
├────────────┬───────────────────────────────────┬─────────────┤
│ Binder     │ Editor                            │ Inspector   │
│ 260px      │ flexible, text column centred     │ 300px       │
│ sidebar bg │ page bg, max width 68ch           │ sidebar bg  │
│            │                                   │             │
├────────────┴───────────────────────────────────┴─────────────┤
│ Status bar (24px): word count, target, sync state            │
└──────────────────────────────────────────────────────────────┘
```

- **Binder** (left). The manuscript tree, research folder and Obsidian vault links. Resizable from 200 to 400px. Collapsible.
- **Editor** (centre). Shows one document, a scrivenings view of several, a corkboard or an outline. The text column is centred with at least `--lz-space-8` of side margin.
- **Inspector** (right). Synopsis, notes, metadata, labels and status for the selected document. Hidden by default.
- **Status bar**. Word count for the document and the session, target progress and save state.

Panels are separated by a 1px `--lz-border-subtle` line, not by shadows.

### Focus mode

Focus mode hides the binder, inspector, title bar content and status bar. Only the text column stays on the page background. Moving the pointer to a window edge reveals that edge's panel. Pressing Escape leaves focus mode.

### Split editor

The editor can split vertically or horizontally into two panes. Each pane has its own header with the document title and a close button. The active pane gets a 2px `--lz-accent` line along its top edge.

## Window edge

v0.1.0 draws a 1px `--lz-border-strong` frame round a window that is not maximised or full screen, with square corners. Against a dark desktop it reads as a light grey outline.

Proposal 074 replaces it, in both themes, with `--lz-radius-window` (12px) corners and `--lz-window-edge`: an inset hairline drawn on a layer above the page, so it never shifts the layout.

| Theme | Edge | Why |
|---|---|---|
| Light | 1px of 18% ink inside the edge | Separates a white window from a white or pale desktop without a grey frame |
| Dark | 1px of 60% black, then 1px of 6% white inside it | The dark line meets the desktop, and the faint light line catches the corner, so the window holds its shape on a dark desktop without a bright outline |

Both are removed, with the radius, when the window is maximised or full screen. The edge is decoration, not a control boundary, so it has no contrast target. The app ticket has to make the Tauri window transparent so the corners can show, and check that KWin still draws its window shadow.

## Minimum window size

960 × 600px. Below 1200px wide, the inspector opens as an overlay instead of pushing the editor.
