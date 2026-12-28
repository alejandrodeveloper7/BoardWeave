# Architecture

```
index.html ─ app.js ──┬─ model.js     data, graph of links, edits        (pure)
                      ├─ layout.js    settle, arrange, fit, zoom         (pure)
                      ├─ history.js   undo and redo                      (pure)
                      ├─ examples.js  first-run content                  (pure)
                      ├─ i18n.js      texts in English and Spanish
                      ├─ store.js     one file, backups, repair   ← files (io.js, or a fake in tests)
                      ├─ io.js        Tauri or browser
                      └─ ui/  canvas.js  view, hover lines, dragging
                              boards.js  boards, tasks, subtasks
                              now.js     the "Now" list
                              lines.js   SVG curves
                              popups.js  menu, small form, tooltip
                              dom.js     h, icons, toast, edit in place
```

## Data
Described at the top of `src/model.js`. A link is `[from, to]` ("to" waits for "from") between two boards, tasks or subtasks of the same workstream.
Blocked is never stored: `graph(stream)` works it out from the links, so it cannot be out of date.

Ideas have the shape of a task and live in `board.ideas`, which `graph` does not read. That is why they never count, block or appear in "Now".

## Order graph
To refuse loops and to know what a task unblocks, boards and tasks have two nodes: `start:` and `end:`. What is inside goes after the
start and before the end. A link leaves from the end of a board or task (or from a subtask) and arrives at a start (or at a subtask).
Moving a task to another board changes what is inside what, so `moveTask` checks its links again and removes the ones that no longer fit.

## Flow of a change
1. The UI calls an action of `app` (in `app.js`).
2. The action edits the data in place inside `change()`, which keeps a text snapshot of how it was.
3. `changed()` adds the snapshot to the history, asks `store` to save, and calls `render()`.
4. `render()` builds a new `graph` and draws every board again. Then `settle` moves the boards that would be covered.

Boards of notes are the exception: every key goes straight to the data and to `store` without drawing (`typeNotes`), and leaving the
text adds one step to the history (`startNotes`, `endNotes`). The step is added before the click that took the focus away acts, so
Undo and changing workstream work right after typing.

Drags that edit while moving (boards, column width) take the snapshot at the start and call `changed()` at the end, or `restore()`
if they are cancelled.

## Files
`BoardWeave_data/` next to the exe, or `%APPDATA%\BoardWeave` when that folder is not writable:
`boards.json` (data and settings), `backups/boards-YYYY-MM-DD.json`, `boards-damaged-*.json`, `webview/`, `instance.lock`.
