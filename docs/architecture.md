# Architecture

```
index.html ─ app.js ──┬─ model.js     data, graph of links, edits        (pure)
                      ├─ layout.js    settle, arrange, fit, zoom         (pure)
                      ├─ history.js   undo and redo                      (pure)
                      ├─ examples.js  first-run content                  (pure)
                      ├─ i18n.js      texts in English and Spanish
                      ├─ store.js     one file, backups, repair   ← files (io.js, or a fake in tests)
                      ├─ setup.js     joins common/ (settings, colors, new versions) with this app
                      ├─ io.js        Tauri or browser
                      └─ ui/  canvas.js  view, hover lines, dragging
                              boards.js  boards, tasks, subtasks
                              now.js     the "Now" list
                              lines.js   SVG curves
                              popups.js  menu, small form, tooltip
                              dom.js     h, icons, toast, edit in place
```

## Data
Described at the top of `src/model.js`. A link is `[from, to]` ("to" waits for "from") between any two workstreams, boards, tasks or
subtasks. All links are in `data.links`; files until 0.3 had them in each workstream, and `normalize` joins them.
Blocked is never stored: `graph(data)` works it out from the links, so it cannot be out of date.

Ideas have the shape of a task and live in `board.ideas`, which `graph` does not read. That is why they never count, block or appear in "Now".

## Order graph
To refuse loops and to know what a task unblocks, workstreams, boards and tasks have two nodes: `start:` and `end:`. What is inside goes after the
start and before the end. A link leaves from the end of any of them (or from a subtask) and arrives at a start (or at a subtask).
Moving something to another place changes what is inside what, so the moves check its links again and remove the ones that no longer fit.

## Flow of a change
1. The UI calls an action of `app` (in `app.js`).
2. The action edits the data in place inside `change()`, which keeps a text snapshot of how it was.
3. `changed()` adds the snapshot to the history, asks `store` to save, and calls `render()`.
4. `render()` builds a new `graph` and draws every board again. Then `settle` moves the boards that would be covered.

Boards of notes are the exception: every key goes straight to the data and to `store` without drawing (`typeNotes`), and leaving the
text adds one step to the history (`startNotes`, `endNotes`). The step is added before the click that took the focus away acts, so
Undo and changing workstream work right after typing.

Drags that edit while moving (boards, column width, space between columns) take the snapshot at the start and call `changed()` at the end, or `restore()`
if they are cancelled.

## Lines
`shown(id)` in `canvas.js` says which element stands for something: itself, the title of a board, the task of a hidden subtask, or the
tab of its workstream when it is not on the canvas. Tabs are out of the canvas, so their lines end at its top edge, under the tab.
The lines are those of what is under the mouse, except while a menu is open: then the menu decides (`canvas.point`).

## Files
`BoardWeave_data/` next to the exe, or `%APPDATA%\BoardWeave` when that folder is not writable:
`boards.json` (data), `backups/boards-YYYY-MM-DD.json`, `boards-damaged-*.json`, `webview/` (also the settings), `instance.lock`.

## Network
Only `common/base.js` connects, to `api.github.com`, for the number of the last release. The `csp` allows nothing else, and `open_url`
opens only pages of this repository.
