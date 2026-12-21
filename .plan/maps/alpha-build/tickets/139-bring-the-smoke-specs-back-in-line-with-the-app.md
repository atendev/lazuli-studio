---
type: task
blocked_by: []
---

## Question

Which smoke specs fail because the app changed on purpose, and what do the five specs that never ran on CI say?

## What is known

- The smoke suite had not run on CI since `dfcf5d1`, because an earlier gate failed first. Run 50708747848 was the first to reach it.
- In that run WebKitWebDriver died after `restoreTwoWindows.spec`, so savefailed, startwindow, titlebar, window and wordcount never started.

## Done when

- [x] Every spec runs and passes on CI.

## Answer

All test faults. The app is right in each case. All 15 specs passed on CI in run 50724650898.

- **Window title.** documents, restore and restoreTwoWindows expected the Project name alone. The title is now "Document – Project" when a Document is open.
- **Drag events.** binder sent drag events without a `DataTransfer`. A real drag always has one, and the Binder now uses it.
- **Open failed dialog.** startwindow read the folder from an element that [088](./088-dialog-and-start-screen-overflow-and-copy.md) replaced, and expected only an OK button. The dialog now has Copy path, Open another project… and OK. The mocked UI spec uses the same helper now, so the next change to the dialog fails in a gate that also runs without the built app.

Of the five that never ran, only startwindow failed.

Why WebKitWebDriver died is not known. It happened as a failed two-window session was being deleted. Replaying that spec in the container failed the same way, but the driver lived and the next spec ran.
