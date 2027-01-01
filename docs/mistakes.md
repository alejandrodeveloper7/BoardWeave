# Mistakes already made (do not repeat)

**M-001 · Double-clicking a title also created a board**
The title was replaced by an input during the event, so `closest('.board')` found nothing when it reached the canvas. Check
`e.target === canvas` instead of looking for what it is not.

**M-002 · Saving a text by clicking elsewhere lost that click**
Losing the focus drew the boards again between pressing and releasing the button. `afterPress` waits for the release.

**M-003 · Arrange failed with links from subtasks**
The board of an item was looked up among tasks only. `graph().boardOf` answers for both.

**M-004 · Boards covered each other when their tasks grew**
Positions were fixed while sizes changed. `settle` runs after every drawing.

**M-005 · A UI scenario failed only on a busy computer**
A text edited in place is saved in a timer after the click (M-002), and the test counted elements before it ran. In
`tests/ui/run.mjs`, wait for the result with `waitFor()` when it follows an edit; do not count right away.

**M-006 · Lines between columns could not be seen**
The gap was 4 px and the curves swung further than that. The gap has to fit a curve and its arrow, and the bend of a curve cannot be
longer than the distance it covers (`curve` in `ui/lines.js`).

**M-007 · Settings was a button with text**
The common base gives the contents, not the button, and it was drawn differently from the sibling apps. Before adding something shared, look at
how the others show it: same icon, same place.

**M-008 · A finished link could only be removed by reopening its source**
The padlock listed only what still blocks, and it was gone once nothing did. A list to remove things has to show all of them, not only the
active ones (`graph().waits`).

## Inherited from the sibling apps (same stack)
- Build with MSVC on CI so `WebView2Loader.dll` is linked statically.
- FileDescription is only set by the rcedit step in CI; tauri-build ignores it.
- The development environment cannot push tags, so CI creates them.
- `[hidden]` needs `!important`, or any class with `display` wins.
