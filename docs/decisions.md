# Decisions

Format: **ID · title** – decision, why, alternatives rejected. Never delete; mark superseded.

**D-001 · Same stack as the sibling apps: Tauri 2 + plain ES modules**
CI release, exe metadata, manifest, portable folder and documentation are reused.

**D-002 · Blocked is worked out, not set**
A "blocked" column has to be updated by hand and ends up wrong. Links say what waits for what, and the state follows from them.
Only waits that the app cannot know (another person, a delivery) are marked by hand, with their own color.

**D-003 · Links join tasks and subtasks, not boards**
_Superseded by D-017._
A line between boards does not say what is missing. Linking whole boards was tried in the prototype and removed.

**D-004 · Lines only on hover**
With all the lines visible, a few boards are already a tangle. The color and the padlock say that a task is blocked; the lines say by what.

**D-005 · A blocked subtask does not block its task**
The rest of the task can go on. The task is blocked when every subtask left in it is.

**D-006 · Columns fit their longest task**
One line per task is easier to read. A width chosen by hand wins until a double click on the edge. Texts wrap at 560 px, so one long
task does not make a giant board.

**D-007 · The typeface travels with the app**
Column widths depend on the font, so the same boards look the same on every PC. Figtree is under the OFL; two files, 29 KB.

**D-008 · Draw everything again after each change**
Simple, and quick enough: 300 tasks take well under the 250 ms limit of the test. Rejected for now: updating only what changed.

**D-009 · Undo with text snapshots of all the data**
Every action is undone the same way, with nothing to write per action. The data of a person is small. The last 100 changes are kept.

**D-010 · One data file next to the exe, and a backup per day of use**
Portable and easy to copy. The backup is made before the first save of the day, so it holds the state of the day before. 14 are kept.
A damaged file is never deleted. If the file exists but cannot be read, nothing is saved, because that would replace it.

**D-011 · Adding a copy never replaces what is there**
Its workstreams are added next to the current ones with new ids. Nothing can be lost by choosing the wrong file.

**D-012 · One window per data folder**
Two copies saving to the same file would overwrite each other. An exclusively opened lock file, so no extra dependency is needed.

**D-013 · Ideas belong to a board and are folded**
An idea is not pending work: mixed with tasks it would fill "Now". One list per board keeps each idea next to what it is about.
It unfolds over what is on its left without moving other boards, because it is open only for a moment. Whether it is open is not saved.
Rejected: one board of ideas per workstream, far from the board each idea is about.

**D-014 · An idea has the shape of a task**
Subtasks and comments survive going to the ideas and back. Links are removed, since something that may never be done cannot block.

**D-015 · Notes are a board with a single text**
Comments are hidden until hover; these have to be in sight, so they get their own color and no columns. An empty board offers to become
one, so there is still a single way to create boards. Rejected: another button or menu to create them.

**D-016 · Columns can be renamed, not added**
Three states cover "to design, in development, ready" as well as the usual names, and links and "Now" keep their meaning. When the
last column has its own name its tasks are not crossed out, because it is usually a place to stay and not an end.

**D-017 · Links join any two of boards, tasks and subtasks**
Some work waits for a whole topic, and linking its tasks one by one breaks when a new one is added. A board is done when all its
tasks are; an empty one is not, because it is still to be filled. Boards of notes have no links, since they cannot be finished.

**D-018 · A blocked board does not paint its tasks**
The board turns red and has the padlock. Its tasks keep their own state, so what else blocks them can still be seen. They cannot start
and are not in "Now".

**D-019 · A board that changes workstream leaves its outside links behind**
_Superseded by D-020._
Links belong to a workstream, because lines, "Now" and "Arrange" work on one canvas. The app says how many were removed, and undo brings
everything back. The view stays where it was, to be able to move several boards in a row.

**D-020 · One list of links for all the data**
Once a workstream can block and be blocked, a loop can go through several of them, so the graph has to see everything. With one list,
links between things of different workstreams come for free, and a board keeps its links when it moves. Their lines go to the tab of the
other workstream. Rejected: a second list only for workstreams, with two ways to look for loops.

**D-021 · The mark of where things land is out of the flow**
A bar over the gap instead of an empty space: nothing moves under the mouse while dragging, so the target does not jump.

**D-022 · Notes on opening are copies to read, in a layer over the app**
Each board of notes decides if it shows, whatever its workstream. They are closed with one key or click. Rejected: moving the view to the
board, which shows only one and changes the workstream that was open.

**D-023 · Colors are a tint**
Eight tints mixed with the background, so texts, padlocks and states are still readable. Red is not one of them: it means blocked.

**D-024 · MIT with the Commons Clause**
The code can be read, used at work and changed, but the app cannot be sold. The plain MIT License was replaced because it allows
reselling it. Write "source available", never "open source".

**D-025 · Common base as a copied folder**
Settings, languages, colors and the notice of new versions are the same in several apps. `src/common/` is copied unchanged and has a
version number. A package or a submodule was rejected: the apps have no build step, and one repository should be enough to build.

**D-026 · Settings are kept apart from the boards**
The base keeps them in the storage of the webview, inside the data folder. The language that `boards.json` had until 0.4 is read once.
Copies of the boards carry no settings.

**D-027 · Links stay lilac**
The accent marks what is selected, focused or pressed. The lines and dots of links keep their color: next to red, blue, yellow and
green, an accent of the same tone would look like a state.

**D-028 · The space after each column is set by hand, per board**
How much room the lines need depends on how many cross there, so it is dragged like the width of a column. It is a track of its own
in the grid, and the strip itself is the handle. With several boards selected, all change together. Rejected: one setting for the whole
app, which would also spread out the boards that need no room.

**D-029 · Finished links stay, and can be removed without reopening anything**
A finished link still tells what came first, and blocks again if its source is reopened, so it is not removed by itself. What is free now
has an open padlock, only on hover to keep the boards calm. Its place is kept, so nothing moves when it appears.
