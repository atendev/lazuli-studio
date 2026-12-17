# 119 decision report

Audit: single-mode (Claude seat only; Gemini and GPT out of quota). Round 2 APPROVE, score 8. Round 1 DISAPPROVE 7.

1. API shape. `show(text, action?: { label, run })`; `useToast` now also returns `dismiss`. `ToastLayer` takes `{ toast, onDismiss }` instead of `text` (implementer). Small and plain for ticket 116's Undo.
2. No auto-dismiss. The effect skips the timer when the toast has an action. A later plain toast replaces it and auto-dismisses again.
3. Dismiss path. The action button runs `run` and closes the toast; a ghost "Dismiss" button closes without running; Escape closes when focus is inside an action toast. Both buttons are native, so Tab reaches them.
4. Pointer events. The layer stays click-through; only an action toast takes pointer events.
5. Mount. `ProjectWindow.tsx` changed only on the toast layer mount line and the `useToast` destructure.
6. Audit. Round 1 blocking: light/dark test measures no contrast. Rebutted: `scripts/contrast.ts` already checks text-secondary (ghost button) on bg-raised in both themes (88 pairs ok). Fixed: hard-coded tab count, duplicate CSS rule. Declined minors: focus does not move into the toast, and is not restored after Undo or Dismiss (stealing focus from the editor is worse for a background notice); test name implies contrast.

Not done: no virtual KWin screenshot; light and dark checked by computed-colour test and contrast.ts. WebKit, Playwright and smoke do not run on this host. Chromium Vitest 741 pass (findPanel flake on one run, passed on rerun). tsc clean, biome clean except known warnings.
