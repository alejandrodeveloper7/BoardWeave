# Decisions

Format: **ID · title** – decision, why, alternatives rejected. Never delete; mark superseded.

**D-001 · Same stack as the sibling apps: Tauri 2 + plain ES modules**
CI release, exe metadata, manifest, portable folder and documentation are reused.

**D-002 · Blocked is worked out, not set**
A "blocked" column has to be updated by hand and ends up wrong. Links say what waits for what, and the state follows from them.
Only waits that the app cannot know (another person, a delivery) are marked by hand, with their own color.

**D-003 · Links join tasks and subtasks, not boards**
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
