# Elevation and motion

## Elevation

Lazuli is mostly flat. Panels sit side by side and use borders. Shadows appear only on things that float above the window.

| Level | Shadow | Background | Use |
|---|---|---|---|
| 0 | none | canvas, sidebar, page | Panels and the editor |
| 1 | `--lz-shadow-sm` | raised | Corkboard index cards, dragged rows |
| 2 | `--lz-shadow-md` | raised | Menus, popovers, tooltips, autocomplete |
| 3 | `--lz-shadow-lg` | raised | Dialogs, command palette |

In dark mode, shadows are hard to see, so every floating surface also gets a 1px `--lz-border-default` border.

Dialogs and the command palette dim the window behind them with a scrim: `rgba(0, 0, 0, 0.32)` in light, `rgba(0, 0, 0, 0.5)` in dark.

### Z order

| Token | Value | Use |
|---|---|---|
| `--lz-z-panel` | 10 | Overlay inspector, resizing handles |
| `--lz-z-popover` | 100 | Menus, tooltips |
| `--lz-z-modal` | 200 | Dialogs, command palette |
| `--lz-z-toast` | 300 | Toasts |

## Motion

Motion tells the writer what changed. It is never decoration.

| Token | Value | Use |
|---|---|---|
| `--lz-duration-fast` | 100ms | Hover, pressed, checkbox |
| `--lz-duration-base` | 160ms | Menus opening, tree rows expanding, toasts |
| `--lz-duration-slow` | 240ms | Panels sliding, dialogs, entering focus mode |
| `--lz-ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | Things appearing |
| `--lz-ease-in-out` | `cubic-bezier(0.4, 0, 0.2, 1)` | Things moving between two places |

Rules:

- Nothing in the editor animates while the writer types. That includes word counts, autosave indicators and spelling underlines.
- Things leave faster than they arrive. Use about two thirds of the entry duration for exit.
- Menus fade and move 4px. Dialogs fade and scale from 0.98. Panels slide their own width.
- With `prefers-reduced-motion: reduce`, every duration becomes 0ms. `tokens.css` already handles this.
- The text cursor blinks at the OS rate. Offer a setting to stop the blink.
