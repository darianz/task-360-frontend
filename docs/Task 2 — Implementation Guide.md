# Task 2 — Implementation Guide

A small task board that opens with data already on screen. One Zustand store feeds five views. The point is to show shared state clearly, not to build a sync engine.

[Task 2 — Shared-State Task Board Design & Decisions](./Task%202%20%E2%80%94%20Shared-State%20Task%20Board%20Design%20%26%20Decisions.md) is background only. Ignore its SSE stream, versions, epochs, and pending-mutation queue. Follow this guide and the chunk files.

Implement one chunk at a time. Finish its check, summarize the result, and wait before the next chunk.

## What the reviewer should see

The page opens on four tasks, three people, and one unassigned task. No setup is required.

- Change a status in the list. The summary and assignee groups update on the next render.
- Edit the selected task in the editor. The same store update shows up everywhere.
- Add a task, then delete it. Every view follows.
- Leave the page open. Within a few seconds the server changes one existing task and the activity log says `system`.

Counts, sort order, and groups are calculated from `tasks` while rendering. They are not stored.

## Stack

Node.js 22, npm, TypeScript `strict`, React 19, Vite, Zustand, Express 4, Vitest, and plain CSS. `tsx` and `concurrently` are only there so `npm run dev` starts the API and the page together.

Do not add Redux, SSE, WebSockets, a database, retries, task versions, conflict badges, or a mutation queue. Polling is the intended design: the page asks `GET /api/board` every 2 seconds, and the server changes one random existing task every 3 seconds.

## Preseeded board

Use this data in both the client and the server. Do not make the reviewer create it.

| id | name |
| --- | --- |
| `m1` | Ada |
| `m2` | Grace |
| `m3` | Lin |

| id | title | assignee | status | priority | created |
| --- | --- | --- | --- | --- | --- |
| `t1` | Write the brief | Ada | `todo` | `high` | `2026-12-02T08:00:00.000Z` |
| `t2` | Review the copy | Grace | `in_progress` | `medium` | `2026-12-02T08:05:00.000Z` |
| `t3` | Ship the board | Unassigned | `done` | `low` | `2026-12-02T08:10:00.000Z` |
| `t4` | Fix the layout | Ada | `todo` | `medium` | `2026-12-02T08:15:00.000Z` |

Lin has zero tasks, so an empty group is visible. Activities start empty. The first thing that fills the log is a user edit or the server's `system` change.

## Contract

```ts
type Status = 'todo' | 'in_progress' | 'done';
type Priority = 'low' | 'medium' | 'high';
type Member = { id: string; name: string };
type Task = {
  id: string;
  title: string;
  assigneeId: string | null;
  status: Status;
  priority: Priority;
  createdAt: string;
};
type TaskPatch = Partial<Pick<Task, 'title' | 'assigneeId' | 'status' | 'priority'>>;
type Activity = {
  id: string;
  at: string;
  actor: 'user' | 'system';
  taskId: string;
  taskTitle: string;
  field: 'title' | 'assigneeId' | 'status' | 'priority';
  previousValue: string | null;
  nextValue: string | null;
};
type BoardSnapshot = { tasks: Task[]; members: Member[]; activities: Activity[] };

type BoardState = {
  tasks: Task[];
  members: Member[];
  activities: Activity[];
  selectedTaskId: string | null;
  status: 'loading' | 'live' | 'offline';
  writesInFlight: number;
  selectTask: (taskId: string | null) => void;
  applyServerSnapshot: (snapshot: BoardSnapshot) => void;
  createTask: (title: string) => Promise<void>;
  updateTask: (taskId: string, patch: TaskPatch) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
};
```

Rules that are easy to get wrong:

- A create, update, or delete changes `tasks` and prepends its activity in the same Zustand `set`. The screen updates before `fetch` returns.
- A successful response then replaces `tasks` and `activities` with the server body. Create, patch, and delete all return that board.
- `applyServerSnapshot` does nothing when `writesInFlight > 0`. Otherwise it replaces tasks, members, and activities. It never changes `selectedTaskId`.
- The editor stores an id, not a task. If that id is gone, show `This task was deleted.`
- Keep at most 50 activities, newest first.
- A blank title never enters the board. The server answers `400` with `{ error: 'Title is required' }`. An unknown task id is `404`.

Derived helpers live in `selectors.ts`. Call them while rendering. Do not store them and do not refresh them in `useEffect`.

- `sortedTasks`: `high`, then `medium`, then `low`, then older `createdAt` first.
- `statusCounts`: `todo`, `in_progress`, and `done`, with `0` for a missing status.
- `assigneeGroups`: Ada, Grace, Lin, then `Unassigned`, even when a group is empty. Every task is in exactly one group.

Server routes: `GET /api/health`, `GET /api/board`, `POST /api/tasks` with `{ title }`, `PATCH /api/tasks/:id`, and `DELETE /api/tasks/:id`. A created task is `todo`, `medium`, and unassigned. The random updater changes one of `status`, `priority`, or `assigneeId` on a task that exists. It does nothing when the board is empty.

## Chunks

| Chunk | What to build | Done when |
| --- | --- | --- |
| [01 Scaffold](./task-2-chunks/01-scaffold-and-health.md) | Vite page, Express health route, one `npm run dev` | The page loads and the API answers |
| [02 Store](./task-2-chunks/02-state-and-selectors.md) | Seed data, Zustand, selectors, one test | Changing a status changes the derived done count |
| [03 Views](./task-2-chunks/03-local-board-ui.md) | Five regions and the create form | The seeded board reacts in every region |
| [04 Server](./task-2-chunks/04-server-board-api.md) | The same seed, routes, and 3-second updater | A blank title is rejected and a system change appears |
| [05 Poll](./task-2-chunks/05-polling-and-sync.md) | 2-second poll and optimistic writes | The page opens seeded, then follows the server |
| [06 Tests](./task-2-chunks/06-required-tests.md) | The six required tests | `npm test` passes |
| [07 Demo](./task-2-chunks/07-readme-and-final-demo.md) | Short README and click-through | A clean run shows the seeded demo |

## Tests

Fake `fetch` in store tests. Do not wait on the 3-second timer in tests.

| Test | Chunk |
| --- | --- |
| `updating a task updates the derived summary` | 02 |
| `status counts include zeroes and sum to the task count` | 06 |
| `assignee groups include empty members and unassigned tasks` | 06 |
| `create and delete change every derived view` | 06 |
| `snapshot does not replace state while a write is in flight` | 06 |
| `server rejects an empty title` | 06 |

## Files

```text
package.json          dev, test, and build for both processes
server/board.ts       seeded board and synchronous mutations
server/index.ts       routes and the 3-second timer
web/                  Vite app
web/src/store.ts      the only client store
web/src/selectors.ts  sort, counts, groups
web/src/components/   TaskList, TaskEditor, SummaryPanel, AssigneeView, ActivityLog, CreateTaskForm
README.md             what this version does and does not do
```

## Done

The five views read the store, edits show up immediately, the server change arrives on its own, the six tests pass, and the README tells the truth: in-memory data, a 2-second poll, and no offline queue.

## Progress

- [x] 01 Scaffold
- [x] 02 Store and selectors
- [x] 03 Local views
- [x] 04 Server
- [x] 05 Poll and writes
- [x] 06 Tests
- [x] 07 README and demo
