# Chunk 04 — Seeded server

Move the same preseeded board behind Express. Leave the page on its local store for this chunk.

## Prerequisites

Chunk 03 shows the seeded board.

## Steps

1. Add `server/board.ts` with the same members, tasks, and empty activity list as `web/src/seed.ts`.
2. Keep mutations synchronous in that file:
   - `GET` returns `{ tasks, members, activities }`.
   - Create accepts `{ title }`, rejects a blank title with `400`, and otherwise adds a `todo` / `medium` unassigned task.
   - Patch and delete return `404` for an unknown id.
   - Every accepted write prepends an activity with actor `user`, the task title at that moment, the field, and the previous and next values. Success returns the board.
   - Keep the newest 50 activities.
3. Add `applyRandomUpdate`. It picks one existing task and changes `status`, `priority`, or `assigneeId` to a different valid value. Actor is `system`. It does nothing if there are no tasks. It does not start its own timer.
4. In `server/index.ts`, add the board routes and call `applyRandomUpdate` every 3 seconds. Keep the health route.

## Check

Open `http://localhost:3001/api/board` and confirm the four tasks and three members are already there. Post a blank title and confirm `400` with no new task. Wait a few seconds and confirm one `system` activity appears.

The page does not need to show that server change yet.

## Stop

Stop before connecting the page to the API.
