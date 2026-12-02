# Task Board

A small React task board with five views backed by one Zustand store: task list, editor, summary, assignee groups, and activity log. It opens with four seeded tasks, three members, and one unassigned task.

## Run

Node.js 22 and npm are required.

```sh
npm install
npm run dev
```

The page runs at `http://localhost:5173` and the Express API runs at `http://localhost:3001`.

```sh
npm test
npm run build
```

## State and synchronization

Zustand is the single shared client store. Components read the same `tasks`, `members`, and `activities`; counts, ordering, and assignee groups are derived from `tasks` during render rather than stored separately.

The client polls the board every 2 seconds because polling is sufficient for this brief. The in-memory server changes one existing task every 3 seconds. User writes update the store optimistically, and incoming poll snapshots are ignored while a write is in flight.

## Limits

Data is held in memory and resets when the API restarts. There is no database, live stream, write retry, or offline queue. Another browser receives changes on its next poll.
