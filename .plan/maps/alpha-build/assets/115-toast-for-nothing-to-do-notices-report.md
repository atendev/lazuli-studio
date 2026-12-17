# 115 decision report

Audit: single-mode (Claude seat only; Gemini and GPT out of quota). Round 2 APPROVE, score 8.

1. Does a toast fit? Options: Sonner, a tiny in-app component, rule out. Choice: tiny in-app component (implementer). `design-system/components.md` already specifies a Toast (bottom right, 320px, elevation 2, radius md, icon plus one line, 5s auto-dismiss), and the alpha scope needs one notice. No dependency added.
2. Surface shape. `useToast()` holds one message; a new one replaces the old and restarts the 5s timer. `ToastLayer` is a persistent `aria-live="polite"` region (not `role="status"`, which would clash with the status bar's role in existing tests). Wired in `ProjectWindow.tsx`.
3. Empty Trash. The menu action now shows "The Trash is already empty." when the Trash is empty, and no longer goes through the flush guard in that case (nothing to protect). Non-empty still opens the dialog.
4. Tokens. No `[data-proposal="078"]` values were needed: shadow-md, radius-md, bg-raised, border-subtle and the motion tokens are already in `:root`. Added an `info` icon path to `Icons.tsx`. Motion is off under reduced-motion.
5. Audit. Round 1 DISAPPROVE 7: the light/dark test did not prove the themes differ (fixed: it toggles data-theme on one toast and asserts light differs from dark). Minor declined: timer-restart not asserted (the 5s dismiss test covers the timer). Minor rebutted: the width test passing proves the CSS loads. Round 2 minors declined: null cast (throws anyway), colour transitions (toast.css sets none).

Not done: no screenshot in a virtual KWin; light and dark were checked by a computed-colour Vitest test and `scripts/contrast.ts` (ok, 88 pairs). WebKit, Playwright and smoke do not run on this host. Chromium Vitest: 730 pass; the known flake `findPanel` "a match at the end of a long Document scrolls clear" fails intermittently.

Ticket 116 (undo or confirm for a Trash drop): a toast surface now exists. It supports text only; an action button (needed for Undo) is not built yet, and the spec says action toasts do not auto-dismiss.
