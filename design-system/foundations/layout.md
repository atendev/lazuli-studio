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

| Token | Value | Use |
|---|---|---|
| `--lz-radius-sm` | 4px | Badges, checkboxes, tree row highlight |
| `--lz-radius-md` | 6px | Buttons, inputs, menu items |
| `--lz-radius-lg` | 10px | Menus, popovers, dialogs |
| `--lz-radius-full` | 999px | Pills, toggles |

The manuscript page has no radius and no border. It is a column of text, not a card.

## Control sizes

| Token | Value | Use |
|---|---|---|
| `--lz-control-sm` | 24px | Toolbar icon buttons, inline actions |
| `--lz-control-md` | 28px | Default buttons and inputs |
| `--lz-control-lg` | 32px | Dialog primary actions, start screen |
| `--lz-row-height` | 26px | Binder tree rows, list rows |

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

## Minimum window size

960 × 600px. Below 1200px wide, the inspector opens as an overlay instead of pushing the editor.
