# BoardWeave

![A subtask is linked to a task on another board, which turns red. Then the tasks are finished one by one, and each one unblocks the next until every board is green](docs/images/hero.gif)

**Task boards that know what blocks what.** BoardWeave is a portable Windows app for projects with many fronts. Give each topic its own small board, draw a line from a task to whatever has to wait for it, and stop wondering what comes next: tasks unblock by themselves, and one click shows only what you can do now.

![BoardWeave with the four boards of a small game: hovering over a blocked task shows the lines to everything it waits for](docs/images/screenshot.png)

**Download:** get the latest `BoardWeave-<version>-portable-win64.zip` from [Releases](../../releases), unzip the folder and run `BoardWeave.exe`. There is nothing to install.

## Highlights

- **Blocked means blocked.** Link two tasks, or whole boards, and the second one stays locked until the first is done. You never update a "blocked" label by hand.
- **"Now" answers the question.** A list with only what you can start today. What unblocks the most is at the top.
- **Ideas stay out of the way.** Each board keeps its ideas folded on its left edge. Drag one to a column when it is time to do it.
- **Calm by default.** Lines appear only when you hover over a task, and every task fits on one line.
- **Yours and private.** No account and no install. Everything is saved in a folder next to the app, with daily backups, and your boards never leave your PC.

## All features

- **Workstreams:** one tab for each area, such as a game, the house or a course, with its own canvas. Drag the tabs to change their order.
- **Boards:**
  - Double-click the background to create one, and drag it anywhere. Boards move aside when another one grows, so they never cover each other.
  - Three columns: Done, To do and In progress. They fit their longest task, or the width you give them. The space between them can be changed too, to see the lines better.
  - Rename the columns of any board, for example To design, In development and Ready to use.
  - Eight colors, for boards and notes.
  - Hold Shift to select several boards, with a rectangle or one by one, and move them together.
  - Move a board to another workstream, or to a new one, from its menu.
  - "Arrange" places the boards from left to right, following their links.
- **Tasks:**
  - Drag them between columns and boards, or finish them with one click. A bar shows where they will land.
  - Drag subtasks to change their order or to take them to another task.
  - Subtasks with their own checkbox. Right-click a task to add several in a row.
  - Comments that show up on hover, like in a spreadsheet, for tasks and boards.
- **Ideas:** a list for each board, behind the arrow on its left edge. Ideas do not count as pending. Drag them to a column to turn them into tasks, or drag a task there to leave it for later.
- **Notes:** boards of their own color with only a text, always in sight. They can also be shown in the middle of the window when the app opens.
- **Links:**
  - From any workstream, board, task or subtask to any other, also between workstreams. Drag the lilac dot to make one.
  - A board is done when all its tasks are. While it is blocked, none of its tasks can start.
  - Click the padlock to see what blocks a task and to remove a link, also when what it waited for is already finished. Each entry of the list shows its line.
  - Loops, where two tasks would wait for each other, are not allowed.
- **Waiting for someone:** mark a task that depends on another person. It has its own color, and its own section in "Now".
- **Safe:** saves by itself, undo and redo, a backup for each of the last 14 days of use, and copies to move your work to another PC.
- **Shortcuts:** `Ctrl+Z` undo, `Ctrl+Y` redo, `Esc` cancel a drag, wheel to zoom.
- **Interface:** English and Spanish, dark, with the background and accent colors you choose. Colors with a meaning, such as blocked or done, stay the same.
- **Private:** the only connection asks GitHub, once a day at most, whether there is a new version. It sends nothing about you, and you can turn it off.

Requirements: Windows 11 with Microsoft Edge WebView2, which is already included. The .exe is not signed, so SmartScreen may warn the first time. Choose "More info" and then "Run anyway".

## Building on Windows

1. Install [Rust](https://rustup.rs) with the Visual Studio Build Tools ("Desktop development with C++" workload).
2. In `src-tauri/`, run `cargo build --release`. The executable is written to `src-tauri/target/release/boardweave.exe`.

BoardWeave is built with Tauri 2 (Rust) and plain JavaScript modules, with no JS dependencies. To try the interface in a browser, run `npm run dev` with [Node.js](https://nodejs.org) 22 and open http://localhost:5179.

## Tests

`npm test` needs Node.js 22 and installs nothing. It checks the links and what they block, the layout of the boards, saving and backups, and both languages.

`node tests/ui/run.mjs` drives the whole interface in a browser. It needs [Playwright](https://playwright.dev).

## License

BoardWeave is source available under the [MIT License with the Commons Clause](LICENSE). You can use it for free, also at work, read the code and change it. You cannot sell BoardWeave, or a product or service whose value comes mostly from it.

The libraries inside the app keep their own licenses, listed in `THIRD-PARTY-NOTICES.txt` in the download. The typeface is [Figtree](https://github.com/erikdkennedy/figtree), under the [SIL Open Font License](src/fonts/OFL.txt).
