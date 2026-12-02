# Chunk 06 — Tests

Add the remaining tests. No new product behavior unless a test finds a bug.

## Prerequisites

Chunk 05 is green, including the existing update test with `fetch` faked.

## Steps

Add these tests with the names unchanged:

- `status counts include zeroes and sum to the task count`
- `assignee groups include empty members and unassigned tasks`, using Lin and the unassigned task from the seed
- `create and delete change every derived view`
- `snapshot does not replace state while a write is in flight`
- `server rejects an empty title`

Selector tests call the pure helpers. Store tests reset state and fake `fetch`; they never contact port 3001. The server test calls the board function directly with `'   '`, expects `400`, and expects the seeded task count to stay at 4. It must not import `server/index.ts` or wait on the 3-second timer.

Set Vitest so a run with no tests fails.

## Check

`npm test` reports all six names passing. `npm run build` still passes.

## Stop

Stop before the README. A component test is optional, and only after these six pass.
