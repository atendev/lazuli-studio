# Ticket 129 decision report

Audit: single-mode (sonnet seat), round 1, APPROVE 9/10, no blocking problems.

| Decision | Options | Choice | By |
|---|---|---|---|
| Merge direction | Keep Page names; keep focus.spec / saveFailed.spec | Kept `focus.spec.ts` and `saveFailed.spec.ts`; deleted the two `*Page.spec.ts` files | main thread |
| Shared mock | Unify mocks; keep each | Kept each mock under its own name (`mockDesignCore` / `mockHelperCore`; own view and text for focus), because the pairs use different views, texts and handlers. saveFailed's helper test reuses the shared `view`. | main thread |
| Test bodies | Reword; leave | Left unchanged except renames | main thread |
| Verification | WebKit | WebKit is not installed here; ran on Chromium (`LAZULI_BROWSER=chromium`): 10 of 10 pass. biome and tsc clean. WebKit first runs on CI. | main thread |

Minor declined: the .plan tickets and assets that name the old spec files are historical records, left as written.
