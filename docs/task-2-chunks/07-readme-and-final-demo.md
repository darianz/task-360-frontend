# Chunk 07 — README and demo

Write the short explanation and click through the seeded board.

## Prerequisites

All six tests pass and `npm run dev` shows the server change without a refresh.

## Steps

Replace the template README with one short page:

1. This is a task board with five views of one Zustand store.
2. `npm install`, `npm run dev`, `npm test`, and `npm run build`.
3. Zustand is the single shared store.
4. Counts and groups are derived from `tasks` during render.
5. Polling is used because the brief allows it and it is enough here.
6. The poll is every 2 seconds. The server changes one existing task every 3 seconds.
7. A poll waits while a user write is in flight.
8. The data is in memory, there is no offline queue, and another browser catches up on its next poll.

Say that the board opens with four seeded tasks. Do not claim live streams, retries, or saved data after a restart.

Remove leftover debug output, then run the demo:

1. Show all five views, already filled.
2. Change a status in the list and show the summary and assignee group.
3. Reassign the selected task and show both groups change.
4. Add a task, select it, and delete it.
5. Wait for a `system` activity and show that task in the other views.
6. Run `npm test`.

## Check

From the repository root, `npm install`, `npm test`, `npm run build`, and `npm run dev` work. Reloading shows the current server board. Restarting the API returns the original seed.

## Stop

This is the last chunk. Report the demo result.
