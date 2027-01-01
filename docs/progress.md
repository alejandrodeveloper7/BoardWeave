# Progress

_Version: 0.6.0_

## State
The whole interface is checked in headless Chromium with a fake backend, and the Rust side compiles for Windows.
Not checked yet in the native window: file dialogs, closing with unsaved changes, second launch.

## Done (v0.6.0)
- The space after each column can be dragged, in one board or in all the selected ones.
- Finished links can be removed: an open padlock on hover, and the list of the padlock includes them.
- The entries of a menu that name a link show its line.

## Done (v0.5.1)
- Top bar as in the sibling apps: undo and settings are square buttons with an icon, settings on the right, and the new version next to it.

## Done (v0.5.0)
- Common base: settings with language, background and accent colors, notice of new versions, link for bugs and ideas.
- MIT with the Commons Clause, forms for issues.

## Done (v0.4.0)
- Links to and from workstreams, and between things of different workstreams.
- Order of workstreams and subtasks by dragging, with a bar that shows where things will land.
- Selection of boards with Shift; they move, change color and change workstream together.
- Colors of boards and notes. Notes shown in the middle of the window on opening.
- Wider gap between columns, for the lines.

## Done (v0.3.0)
- Links between any two of boards, tasks and subtasks.
- Boards move to another workstream, or to a new one, from their menu.

## Done (v0.2.2)
- The help is a list behind a "?" in the corner, shown on hover.

## Done (v0.2.1)
- Right click on a task adds subtasks, and the box stays open to add several.

## Done (v0.2.0)
- Ideas folded on the left edge of each board; to a column and back by dragging or from the menu.
- Boards of notes: only a text, saved while it is typed.
- Own names for the columns of a board.

## Done (v0.1.0)
- Workstreams, boards with three columns, tasks, subtasks, comments, waiting for someone.
- Links between any two items, loops refused, lines on hover, unlink from the padlock or the menu.
- "Now", "Arrange", boards that move aside, columns that fit their text or a chosen width.
- One data file with daily backups, repair of damaged files, copies to move data, undo and redo.
- English and Spanish. Two example workstreams on the first run.

## Next steps
- Try 0.6.0 on Windows: settings, colors, links to the browser.
- Polish what shows up in daily use.

## Ideas, not decided
- Dates and reminders are left to a separate app: they need to notify with the window closed, and nothing here depends on a date.
- Search, time estimates, a shopping list across boards, a phone view of "Now".
