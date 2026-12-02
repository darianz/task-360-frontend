# Chunk 05 — Poll the seeded server

Connect the page to the server without taking the seed data off the screen.

## Prerequisites

The local page and the seeded API both work.

## Steps

1. Add `web/src/api.ts` for `GET /api/board`, create, patch, and delete. Throw when the response is not OK. This file is the only place that calls `fetch`, apart from the store actions that use it.
2. Keep the client seed as the first paint. Do not start from an empty list. The reviewer should see the four tasks while the first request is in flight.
3. In `App`, load the board on mount and then every 2 seconds. Clear the timer on unmount. Apply the response with `applyServerSnapshot`. On failure, set `status` to `offline` and leave the visible tasks in place.
4. Wrap each user write:
   - Increment `writesInFlight` in the same `set` as the optimistic task and activity change.
   - Send the request after that.
   - On success, replace `tasks` and `activities` with the server body and set `status` to `live`.
   - On failure, set `status` to `offline`. Do not retry.
   - Decrement `writesInFlight` in `finally`.
5. Show `live` or `offline` somewhere small. Remove the old health text.
6. The existing test now needs a fake `fetch` because update calls the API. Return a board whose task is `done`, and keep the same assertion.

The snapshot guard from chunk 02 is what stops an older poll from wiping an edit that has not finished. Do not add versions or a request queue to improve it.

## Check

Reload. The seeded tasks are visible immediately, then a `system` activity shows up on its own and the other regions follow. Change a status and confirm it does not disappear when a poll lands during the save.

`npm test` still passes.

## Stop

Stop before writing the rest of the tests.
