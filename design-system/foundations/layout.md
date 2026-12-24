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
| `--lz-radius-sm` | 6px | Badges, checkboxes, tree row highlight, menu items |
| `--lz-radius-md` | 8px | Buttons, inputs, selects, toasts, cards |
| `--lz-radius-lg` | 12px | Menus, popovers, dialogs |
| `--lz-radius-window` | 12px | The app window's corners when it is not maximised or full screen |
| `--lz-radius-full` | 999px | Pills, toggles |

These are decided (074, approved). Before 074 the app had 4/6/10px and square window corners; [preview/index.html](../preview/index.html) keeps the before/after comparison.

The step stays 2px between sizes so nested corners keep reading as one family. A menu is `lg` with a 6px inner padding and `sm` items: 6 + 6 = 12, so the item corners sit concentric with the menu's. A dialog is `lg` with 24px padding; at that distance the inner controls (`md`) read as separate objects, so they are not matched to it.

The manuscript page has no radius and no border. It is a column of text, not a card.

## Control sizes

| Token | Value | Use |
|---|---|---|
| `--lz-control-sm` | 24px | Toolbar icon buttons, inline actions |
| `--lz-control-md` | 28px | Default buttons outside forms |
| `--lz-control-lg` | 32px | Start screen, every dialog and form field, and the buttons in a form row |
| `--lz-row-height` | 26px | Binder tree rows, list rows |

Form spacing: `--lz-input-height` (32px), `--lz-input-pad-x` (10px), `--lz-field-label-gap` (6px between a label and its field) and `--lz-field-stack-gap` (16px between fields).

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

Before 074 the app drew a 1px `--lz-border-strong` frame round a window that was not maximised or full screen, with square corners. Against a dark desktop it read as a light grey outline.

The window now has, in both themes, `--lz-radius-window` (12px) corners and `--lz-window-edge`: an inset hairline drawn on a layer above the page, so it never shifts the layout.

| Theme | Edge | Why |
|---|---|---|
| Light | 1px of 18% ink inside the edge | Separates a white window from a white or pale desktop without a grey frame |
| Dark | 1px of 60% black, then 1px of 6% white inside it | The dark line meets the desktop, and the faint light line catches the corner, so the window holds its shape on a dark desktop without a bright outline |

Both are removed, with the radius, when the window is maximised or full screen. Where no compositor runs (openbox, or a desktop with compositing turned off) the radius is 0 and the hairline stays, because a transparent corner would show black. The edge is decoration, not a control boundary, so it has no contrast target. The Tauri windows are transparent when the page draws its own chrome, so the corners show through, and the `body` background is transparent there. Each element that reaches a corner carries the radius itself. Nothing above the editor may clip to a rounded corner: WebKit then shades every pixel under the clip on every scrolled frame, which made scrolling cost about five times the CPU without a GPU. In an isolated virtual KWin session on Wayland and on X11, KWin draws no shadow round the transparent undecorated window, so the inset hairline is the only edge. The real desktop with the user's own KWin settings is not checked.

## Minimum window size

960 × 600px. Below 1200px wide, the inspector opens as an overlay instead of pushing the editor.
