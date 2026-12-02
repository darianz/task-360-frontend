# Chunk 03 — Seeded board on screen

Render the five regions from the store. The reviewer should see Ada, Grace, Lin, and the four tasks immediately.

## Prerequisites

Chunk 02 passes its test. The store is still local and already seeded.

## Steps

1. Replace the health-only page with the create form and all five regions at once. Use one plain `styles.css`. A simple stacked layout is enough.
2. `TaskList` uses `sortedTasks`. Show title, assignee name, status, and priority. `null` assignee means `Unassigned`. A status choice calls `updateTask` immediately. Delete calls `deleteTask`. The row selects the task. Use `task.id` as the key.
3. `TaskEditor` looks up `selectedTaskId`. No selection says `Select a task to edit.` A missing task says `This task was deleted.` Title saves on blur or Enter. Assignee, status, and priority save immediately.
4. `SummaryPanel` shows every status count, including zero, and one count per member plus `Unassigned`.
5. `AssigneeView` shows Ada, Grace, Lin, and `Unassigned`, even when a group has no tasks.
6. `ActivityLog` reads `activities` in stored order. The newest entry is first.
7. `CreateTaskForm` shows `Title is required.` for an empty submit and does not call the store. A real title calls `createTask` and clears the input.

Subscribe to `state.tasks` and `state.members`, then call the selectors while rendering. Do not select the whole store, keep a second task list, or call `fetch`.

## Check

Open the page. The four seeded tasks are already there, Lin's group is empty, and Ship the board is under Unassigned. Change a status in the list and watch the summary and assignee view update without a refresh. Submit an empty title and confirm no task is added.

`npm test` still passes.

## Stop

Stop before adding the server board. The page is intentionally still local.
