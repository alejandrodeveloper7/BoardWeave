# Catalog – what exists (check here before creating anything)

Keep this in sync with the code, in the same commit.

## Dependencies
| Name | Version | Where | Why |
|---|---|---|---|
| tauri | 2 (`custom-protocol`) | Rust | Window and commands |
| tauri-build | 2 | Rust build | Codegen, Windows resources |
| tauri-plugin-dialog | 2 | Rust + `T.dialog` | Open / save dialogs for copies |
| Figtree | 6.0.0 of `@fontsource-variable/figtree`, latin and latin-ext | `src/fonts/` | Typeface (D-007) |
| rcedit | v2.0.0 | CI only | FileDescription on the exe |

## Rust commands (`src-tauri/src/main.rs`)
| Command | Signature | Notes |
|---|---|---|
| `read_data` | `(name) → text \| null` | null = does not exist |
| `write_data` | `(name, text)` | Temp file + rename; creates the folder |
| `list_data` | `(folder) → names` | A missing folder is empty |
| `remove_data` | `(name)` | |
| `read_copy`, `write_copy` | `(path)`, `(path, text)` | A file chosen in a dialog |
| `open_url` | `(url)` | Opens a page of this repository in the browser; anything else is refused |

Names of `*_data` cannot leave the data folder (`in_data`). Helpers: `write_safely`, `resolve_data_dir`, `single_instance`, `answer_show_requests`.

## Model (`src/model.js`) – pure
| Export | Purpose |
|---|---|
| `newStream`, `newBoard`, `newTask`, `newSub`, `uid` | Create |
| `COLUMNS`, `columnsOf(board)`, `columnOf(task)`, `idsOf(task)` | `done`, `todo`, `doing`; ids of a task and its subtasks. `columnsOf` is `['notes']` in a board of notes |
| `graph(data, stream)` | `item`, `any`, `name`, `done`, `taskOf`, `boardOf`, `streamOf`, `blockers`, `locked`, `waiting`, `blocked`, `waits`, `holding`, `unlocks`, `refusal`, `linksOf`, `linksToShow`, `now`, `readyCount`, `blockedIds` |
| `freed(before, data, changed)` | What a change unblocked |
| `setDone`, `moveTask`, `addLink`, `removeLink`, `removeSub`, `removeTask`, `removeBoard`, `moveBoard`, `moveSub`, `moveStream`, `removeStream`, `setKind`, `addData` | Edits in place. `moveTask` also moves to and from `ideas`. `moveTask`, `moveSub` and `moveBoard` return how many links were lost. `addData` adds other data with new ids |
| `normalize(raw)`, `VERSION`, `COLORS` | Files |

## Layout (`src/layout.js`) – pure
`settle(boxes)` · `arrange(boxes, edges) → Map id → {x, y}` · `fitView(boxes, W, H)` · `zoomView(view, factor, cx, cy)` · `MIN_ZOOM`, `MAX_ZOOM`.

## Others
| Module | Exports |
|---|---|
| `src/history.js` | `createHistory(limit) → {push, undo, redo, canUndo}` |
| `src/common/` | Common base of several apps, copied as it is: see its `README.md`. `createBase`, `wireBase` (its two dialogs), rules of colors and versions |
| `src/setup.js` | `startBase({oldLang, onChange}) → base`, `REPO`; `GREYS`, the variables that follow the background |
| `src/store.js` | `createStore(files, options) → {load, save, flush}`, `serialize`, `deserialize`, `localDay`, `DATA`, `BACKUPS`, `KEEP` |
| `src/i18n.js` | `TEXTS`, `t(key, …)` (also the texts of the base), `setLang`, `getLang` |
| `src/examples.js` | `exampleData(lang)` |
| `src/io.js` | `files`, `saveCopy`, `openCopy`, `onClose`, `appVersion`, `openUrl`, `IS_TAURI` |

## UI
| Module | Exports |
|---|---|
| `src/ui/dom.js` | `$`, `h(spec, props, …)`, `svg`, `icon(name)`, `toast(msg, err)`, `editInPlace(node, value, label, done)`, `afterPress(fn)` |
| `src/ui/popups.js` | `openMenu(anchor, items)` (items `[label, action, show]`; `show()` runs while the entry is pointed at and returns how to end it), `menuOpen`, `askText(anchor, label, value, save)`, `askTexts(anchor, label, add)` (one after another), `showTip(anchor, text)`, `closePopups` |
| `src/ui/lines.js` | `boxOf`, `curve`, `connect`, `toPoint` |
| `src/ui/boards.js` | `drawBoard`, `checkbox`, `badge(kind, text, open)`, `columnTracks`, `columnName(board, column)`, `GAP`, `LEAST_GAP` |
| `src/ui/now.js` | `drawNow` |
| `src/ui/canvas.js` | `createCanvas(app) → {boxes, fit, zoom, dragging, together, point, reset, reveal, flash, slide}`, `boardElement(id)` |

Patterns:
- A menu entry about a link = `linkEntry(link, label)` in `app.js`: it removes the link and shows its line.
- `change(edit)` in `app.js` for every edit; `freeing(item, edit)` when it may unblock something.
- A new kind of drag = one entry in `kinds` of `canvas.js` (`start`, `move`, `drop`, `end`, `click`, `edits`). `ghostOf(text)` follows the mouse, and `mark(box, next, last)` shows where it lands.
- A place where tasks can be dropped = an element with `data-board` and `data-column` that matches `COLUMN` in `canvas.js`.
- An input to add things one after another: `adder` in `boards.js`. Its text survives `render()` through its id and the class `add`.
- Help: the rows of `help` in `i18n.js`, `[gesture, result]`. A new gesture adds its row.
- Fixed texts of `index.html`: `data-t`, `data-t-title` and `data-t-aria-label`, written by `base.localize()`.
- Buttons with only an icon in the top bar: class `square`, with `data-t-title` and `data-t-aria-label`. Settings is the last one, and the notice
  of a new version goes after it, as in the sibling apps.
- A text of the base that has to be different here has the same key in `src/i18n.js` (`base.keepData`).
- `--accent` / `--on-accent` for what is selected, focused or pressed. A new grey is a variable of `:root` and one more name in `GREYS`.
- Colors by meaning: `--done`, `--doing`, `--block`, `--wait`, `--link`, `--mark`, `--notes*`.

## Scripts and tests
- `scripts/dev-server.mjs` (`npm run dev`), `scripts/icon.mjs` (icons from `icon.svg`), `scripts/notices.mjs` (licenses for the zip).
- `tests/*.test.mjs`: model, layout, store, texts and history, and the common base with the greys of the app.
- `tests/ui/app.mjs`: the app in Chromium with files in memory, with `item(text)`, `board(title)`, `tab(name)`, `drag`, `link`, `linkBoard`, `menu`, `saved`, `language`. A fake GitHub answers with `__latest`.
  `run.mjs` = scenarios, `images.mjs` = README images.
