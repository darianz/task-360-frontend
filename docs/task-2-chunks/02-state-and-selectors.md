# Chunk 02 — Store, selectors, and seed data

Put the preseeded board into the client store. No page changes yet.

## Prerequisites

Chunk 01 runs.

## Steps

1. Add the contract types to `web/src/types.ts`.
2. Add the four tasks and three members from the guide to `web/src/seed.ts`. Activities start as `[]`.
3. Create one Zustand store in `web/src/store.ts` from that seed. `selectedTaskId` starts `null`, `status` starts `live`, and `writesInFlight` starts at `0`. Do not import React.
4. `selectTask` stores only the id.
5. `createTask`, `updateTask`, and `deleteTask` update the tasks and prepend the activity in one `set`. They return a promise, but they do not call `fetch` yet.
   - A blank title does nothing.
   - A new task is `todo`, `medium`, and unassigned, and it becomes selected.
   - An update writes one activity per field that actually changed.
   - A delete removes the task and leaves `selectedTaskId` alone, so the editor can show that it was deleted.
6. `applyServerSnapshot` returns immediately when `writesInFlight > 0`. Otherwise it replaces tasks, members, and activities. It does not change the selection.
7. Add pure `sortedTasks`, `statusCounts`, and `assigneeGroups` in `web/src/selectors.ts`. Do not store their results.
8. Add one test, `updating a task updates the derived summary`. Set one `todo` task, mark it `done`, and expect the derived done count to be `1`. Assert the store has no `statusCounts` field.

## Check

`npm test` passes that test. The store still has no `fetch` call.

## Stop

Stop there. The seeded page comes in the next chunk.
