# Task 2 — Shared-State Task Board: Design & Decisions

Dec 2, 2026 · @Elisa

## TL;DR

Five views of one task board stay consistent at every render while two actors write concurrently: the user and a mock server.

- **Authority:** the server is the single point that orders every change and assigns versions. The client is a replica.
- **Client state:** one normalized store holding two facts only: the confirmed server state and a queue of pending local mutations.
- **Derived, never stored:** everything the UI shows, including the displayed task list itself, is computed from those two facts. Counts and groupings cannot drift because they are never stored.
- **Write path:** edits apply optimistically in the same render, travel as absolute field patches over REST, and are reconciled from a versioned Server-Sent Events stream.
- **Main trade-off:** a little more machinery than a single client-side store (a pending queue, per-task versions, a stream sequence number) in exchange for one explicit, tested rule per concurrency edge case.

This is the pattern used by Figma (server-ordered, per-property last-writer-wins), Linear (sequence-numbered deltas) and Replicache (pending mutations rebased on server state), scaled down to a take-home.

## 1. Problem and what is really being tested

The task board is the vehicle. The problem is keeping one source of truth consistent across five readers and two concurrent writers.

The design must hold four invariants at all times:

1. **One truth.** Every component renders from the same state. No component holds its own copy of a task; the editor holds a `selectedTaskId`, not a task object.
2. **Derived never diverges.** Counts, groupings and ordering are computed from the source during render. They are never stored, and never synced with `useEffect`, which would produce one render where the list and the summary disagree.
3. **Concurrent writers converge.** When the user and the server change the same data, every client converges to the server's order. No update is lost to a stale event, and a deleted task never comes back.
4. **History is self-contained.** Each activity entry records the values as they were when the change happened, so renaming or deleting a task never rewrites the log.

The brief's wording points at each one:

| Wording in the brief | What it asks for |
| --- | --- |
| "update immediately and stay consistent" | One store, no per-component copies, no extra render to catch up |
| "derived data must **never** be out of sync" | Do not store derived data: compute it |
| "data also changes on the application side" | A second writer, so ordering and conflicts must be designed |
| "tests for the shared-state logic" | State logic that is pure and testable without React |

Task 1 tests the same principle on the backend: the quota counter and the evidence row change in one atomic transaction. Here the rule is the same on the client: either derive a value, or change it in the same atomic step as its source.

## 2. Goals, non-goals and assumptions

**Goals**

- **G1:** All five views agree at every render, including while edits are in flight.
- **G2:** User edits appear instantly, whatever the network latency.
- **G3:** Concurrent server changes merge by documented, predictable rules.
- **G4:** The shared-state logic is covered by unit, property-based and convergence tests.
- **G5:** The app runs from a clean clone with one command.

**Non-goals** (each could reasonably be a goal; each was left out on purpose)

- Offline-first persistence: pending edits do not survive a page reload.
- Character-level collaborative text editing (OT or CRDT).
- Authentication, users and permissions.
- Durable storage: the server keeps state in memory.
- Manual reordering (drag and drop).
- Production deployment and multi-instance scaling.

**Decisions on ambiguous points**

| Question the brief leaves open | Decision | Why |
| --- | --- | --- |
| Where does the truth live? | The server is authoritative; the client is a replica. | One ordering point makes conflicts coherent, and state survives a reload. |
| What does "right away" mean? | Optimistic: the change is applied locally in the same render, before the server acknowledges it. | Responsiveness must not depend on network latency. |
| How does the editor commit? | Dropdowns commit immediately; text fields commit on blur or Enter. | No mutation and no log entry per keystroke, and no cursor jumps when the server updates the task. |
| Who wins a conflict? | Field-level last-writer-wins in server order. A pending local value shadows the server's value until it is confirmed. | Concurrent edits to different fields both survive; only same-field edits truly conflict. |
| Delete versus a concurrent edit? | The delete wins, and both changes appear in the activity log. | Deleting is a strong intent, and nothing disappears silently. |
| Who can be an assignee? | A fixed roster sent by the server. Every member is shown, even with zero tasks, plus an explicit Unassigned group. | Normalized data, and an empty member is useful information. |
| What does the mock server change? | One random existing task every 2 to 5 seconds (configurable), as actor `system`. Optional latency and failure on writes. | It never touches deleted tasks, and the failure mode makes rollback visible in a demo. |
| Who owns the activity log? | The server: the log is the tail of its event stream, capped at 50 entries. Pending local changes are shown as "saving…". | One history for every client, and it survives a reload. |

## 3. Requirements

Every requirement traces back to the brief (R1 to R6 are its numbered requirements) or to a decision in section 2.

**Functional requirements**

| ID | Requirement | Source |
| --- | --- | --- |
| FR1 | The task list shows every task with title, assignee, status and priority, sorted by priority then creation time, with an inline status control. | Scenario, R1 |
| FR2 | Selecting a task opens it in the editor, which edits title, assignee, status and priority. | Scenario |
| FR3 | The summary panel shows counts by status (every status, including zero) and by assignee (including Unassigned). | Scenario |
| FR4 | The assignee view groups tasks by roster member, showing every member plus Unassigned. | Scenario |
| FR5 | The activity log lists recent changes newest first: actor (you, server, another tab), field before and after, and the task title at the time of the change. Pending changes show as "saving…". | Scenario |
| FR6 | Users can create a task (title required) and delete a task from the list or the editor. | R2 |
| FR7 | An edit made in any component appears in every other component in the same render. | R1 |
| FR8 | The mock server changes a random existing task every few seconds and pushes it over SSE; the change reaches every component. | R3 |
| FR9 | Counts, groupings and ordering are recomputed from the source on every state change and are never stored. | R4 |
| FR10 | A change the server rejects rolls back visibly, with a notice explaining why. | Section 2 |
| FR11 | A connection indicator shows live or reconnecting. | Section 2 |

**Non-functional requirements**

| ID | Quality | Requirement and how it is verified |
| --- | --- | --- |
| NFR1 | Consistency | No render shows derived data that disagrees with the task list. Verified by a property-based test over random event sequences. |
| NFR2 | Responsiveness | Local edits render without waiting for the network. Remote changes render as soon as they are received. |
| NFR3 | Convergence | Once activity stops, every client's displayed state equals the server's state. Verified by a two-client convergence test. |
| NFR4 | Resilience | The client recovers without a manual refresh from SSE disconnects, server restarts, timeouts, and duplicated or out-of-order delivery. |
| NFR5 | Testability | State logic is pure (no DOM, no network). Chaos is deterministic through a seed. |
| NFR6 | Maintainability | Components never import network code, and each consistency rule lives in exactly one module. |
| NFR7 | Operability | `npm install && npm run dev` starts everything from a clean clone; `npm test` runs every test; behaviour is configured through environment variables. |
| NFR8 | Security hygiene | The server validates every mutation with the same schema as the client and never trusts client input. Text is rendered escaped (React default). |
| NFR9 | Performance | Unchanged tasks keep the same object reference and selectors are memoized, so only affected components re-render. Target: a few hundred tasks without visible lag. |

## 4. User stories

Each story has acceptance criteria phrased so it can become a test.

| ID | Story | Acceptance criteria |
| --- | --- | --- |
| US1 | As a team member, I change a task's status in the list so the board reflects progress. | Summary counts and the assignee view update in the same render. The log shows "saving…", then the confirmed entry. |
| US2 | As a lead, I reassign a task in the editor to balance the load. | The task moves to the new member's group, and both members' counts update immediately. |
| US3 | As a team member, I create a task. | It appears in every view at once. An empty title is rejected inline and nothing is sent. |
| US4 | As a team member, I delete a task. | It disappears from every view at once. If it was open in the editor, the editor shows "task deleted". |
| US5 | As a team member, I see teammates' and automated changes live. | Server changes appear in every view on receipt, and the log names the actor. |
| US6 | As a team member, I edit a title while someone else changes the same task. | A change to another field updates live in the editor. A change to the field I am editing shows a "changed remotely" badge and never overwrites my draft. |
| US7 | As a team member, I am told when my change is refused. | The value returns to the confirmed one, and a notice explains why. Unrelated concurrent changes are kept. |
| US8 | As a team member, I keep working through a network blip. | The indicator shows reconnecting. On return the board resyncs without a refresh, and my pending edits are kept and sent. |
| US9 | As a reviewer, I open two tabs. | A change made in one tab appears in the other, and the log shows it came from another client. |

## 5. Architecture

Four layers, each with one job: components project state, the store holds facts and derives the rest, the sync layer is the only code that speaks to the network, and the server orders every change.

&#91;embedded content: architecture · 4 layers, 2 transports\]

The displayed state is the one accented box: it is computed from confirmed and pending, so every component reads the same derived view.

**A user edit, end to end.** The editor calls `updateTask`. The store queues the mutation and the overlay shows it in the same render, in all five views. The sync layer posts it; the server applies it with the shared `applyPatch`, bumps the version and seq, and broadcasts the event to every client. The HTTP response confirms the task locally; the SSE echo then adds the log entry.

**A server change, end to end.** `chaos.ts` picks an existing task and applies a random field change through the same domain function, as actor `system`. The event reaches every client over SSE, passes the seq and version guards, updates confirmed state, and every view re-derives in one render. A field the user has pending stays shadowed until that mutation settles.

## 6. Architecture decisions and trade-offs

Each decision states the choice first, then what was rejected and why. The summary table at the end adds when each choice should be revisited.

**ADR-1: Server-authoritative replica.** The server orders every change and the client is a replica. *Rejected:* a client-authoritative store with a push-only mock. The server would not know about tasks the user created or deleted, would edit ghosts, and the board would reset on reload: two truths. *Also rejected:* pessimistic writes (wait for the server, then render). Correct, but it breaks "right away" as soon as latency is real.

**ADR-2: Optimistic overlay, not snapshot-and-rollback.** The store keeps confirmed state and a pending queue, and the displayed state is confirmed with the pending patches overlaid. *Rejected:* the common pattern of mutating the cache, keeping a snapshot and restoring it on failure. If a server change lands while a mutation is in flight and the mutation then fails, restoring the snapshot erases the newer server change. With an overlay, a failure only removes the pending entry; a confirmation applies the canonical task and removes the entry in the same dispatch.

**ADR-3: Absolute field patches.** A mutation carries only the changed fields as absolute values (`status: 'done'`). *Rejected:* whole-object PUTs, which silently overwrite fields someone else changed meanwhile (lost updates). *Rejected:* relative operations (`toggle`, `bump priority`), which are not safe to replay; replaying a toggle twice cancels the user's action.

**ADR-4: Field-level last-writer-wins in server order.** Concurrent edits to different fields both survive; same-field edits resolve by server order. *Rejected:* strict optimistic concurrency (send `baseVersion`, answer 409 on mismatch), which needs a conflict-resolution UI; kept for later. *Rejected:* OT or CRDTs, which are only needed for collaborative editing inside one text field.

**ADR-5: REST for writes, SSE for reads.** *Rejected:* WebSocket. It needs hand-written reconnection, heartbeats and request/ack correlation, which only pays off at high write rates (cursors, presence, live typing). *Rejected:* polling. It is the simplest and never misses an event, but "immediately" becomes "within N seconds" and the conflict window widens.

**ADR-6: The snapshot is the first message of the SSE stream.** *Rejected:* a separate `GET /snapshot` followed by subscribing. Events emitted between the two calls would be lost or duplicated. On one TCP connection, the snapshot's `seq` is followed by exactly `seq + 1`.

The server makes that handoff atomic: it registers the connection and captures the snapshot synchronously before yielding, queues broadcasts for that connection while the snapshot is being written, then flushes those events in sequence order. Registering only after writing the snapshot would recreate the same lost-event race inside the SSE endpoint.

**ADR-7: Three guards plus an epoch, each with one job.** `seq` (global, per event) proves the stream is complete: a gap triggers a resync. `version` (per task) prevents regression: older or equal versions are ignored, which also absorbs echoes and late HTTP responses. `mutationId` (per client write) makes retries idempotent. `epoch` (per server boot) detects restarts, when versions start again from 1.

**ADR-8: Derived data via memoized selectors.** *Rejected:* storing counts and groupings in state and updating them in reducers (two truths that can diverge). *Rejected:* recomputing them in `useEffect`, which renders once with stale derived data.

**ADR-9: A small custom store exposed through `useSyncExternalStore`.** A pure reducer, about 40 lines of store, tear-free in concurrent rendering. *Rejected:* TanStack Query, whose optimistic pattern is snapshot-and-rollback (ADR-2). *Rejected:* Redux Toolkit, which works but adds ceremony for one slice. *Rejected:* Context with `useReducer`, which re-renders every consumer on every change.

**ADR-10: The editor draft stays local to the editor.** Shared data goes in the store; local, uncommitted intent stays in the component. The draft records each touched field's starting value to detect remote changes.

**ADR-11: The server owns the activity log.** It is the tail of the event stream, so every client shows the same history and it survives a reload. Each event carries the task title at the time of the change.

**ADR-12: One shared `applyPatch` and validation schema.** The server and the client overlay run the same function, so the optimistic prediction cannot disagree with the server except on ordering.

**Summary**

| Chose | Rejected | Why | Revisit when |
| --- | --- | --- | --- |
| Server-authoritative replica | Client-authoritative store | One ordering point; survives reload | Never for a multi-user board |
| Optimistic overlay | Snapshot and rollback | Rollback can erase newer server changes | — |
| Absolute field patches | Whole-object PUT, relative ops | No lost updates; safe to replay | Counters or list operations appear |
| Field-level LWW | 409 on stale version, OT/CRDT | Simple, predictable, enough for short fields | Users report lost edits, or rich-text descriptions are added |
| REST + SSE | WebSocket, polling | Low write rate; status codes; built-in reconnect | Presence, cursors or live typing |
| Snapshot on every (re)connect | Replay from `Last-Event-ID` | Always correct; trivial | Boards large enough that snapshots are slow |
| Memoized selectors | Stored or effect-synced derived data | Cannot diverge by construction | — |
| Custom store + `useSyncExternalStore` | TanStack Query, Redux Toolkit, Context | Full control of overlay rules; no ceremony | The app grows many unrelated slices |
| In-memory server | SQLite | Matches the brief's mock server | Durability is required |

## 7. Data model

The server stores facts, the client stores confirmed facts plus pending intent, and nothing derived is stored anywhere.

**Shared and server types**

```ts
type Status = 'todo' | 'in_progress' | 'done';
type Priority = 'low' | 'medium' | 'high';
type Member = { id: string; name: string };

type Task = {
  id: string;              // UUID generated by the client
  title: string;
  assigneeId: string | null;
  status: Status;
  priority: Priority;
  version: number;         // incremented by the server on every write
  createdAt: string;       // server time, display only
  updatedAt: string;
};

type DisplayedTask = Omit<Task, 'version' | 'createdAt' | 'updatedAt'> & {
  version: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  pendingCreate: boolean;
};

type ServerState = {
  epoch: string;                          // random id drawn at boot
  seq: number;                            // global event counter
  tasks: Map<string, Task>;
  members: Member[];                      // fixed roster
  eventLog: ServerEvent[];                // last 50, ring buffer
  processed: Map<string, MutationResult>; // dedup by mutationId (bounded)
};
```

**Events (server to client) and snapshot**

```ts
type Actor = { kind: 'user'; clientId: string } | { kind: 'system' };

type ServerEvent = {
  seq: number;
  epoch: string;
  type: 'task.created' | 'task.updated' | 'task.deleted';
  taskId: string;
  task: Task | null;           // full canonical task after the change; null if deleted
  changes: { field: keyof Task; from: unknown; to: unknown }[];
  taskTitle: string;           // title at the time of the event
  actor: Actor;
  mutationId: string | null;   // the client write that caused it, if any
  at: string;                  // server time
};

type Snapshot = {
  epoch: string;
  seq: number;                 // last event included
  tasks: Task[];
  members: Member[];
  recentEvents: ServerEvent[];
};
```

**Mutations (client to server)**

```ts
type TaskFields = Pick<Task, 'title' | 'assigneeId' | 'status' | 'priority'>;

type Mutation =
  | { mutationId: string; clientId: string; type: 'create'; taskId: string; fields: TaskFields }
  | { mutationId: string; clientId: string; type: 'update'; taskId: string; patch: Partial<TaskFields> }
  | { mutationId: string; clientId: string; type: 'delete'; taskId: string };

type MutationResult =
  | { ok: true; task: Task | null; version: number }
  | { ok: false; code: 'NOT_FOUND' | 'INVALID'; message: string };
```

**Client state**

```ts
type PendingMutation = Mutation & { state: 'queued' | 'inflight'; attempts: number };

type ClientState = {
  confirmed: {
    epoch: string | null;
    seq: number;
    tasks: Record<string, Task>;   // normalized by id
    members: Member[];
    events: ServerEvent[];         // capped at 50
  };
  pending: PendingMutation[];      // ordered, sent one at a time
  connection: 'connecting' | 'live' | 'reconnecting';
  selectedTaskId: string | null;
  notices: Notice[];               // rejections and resyncs, shown as toasts
};
```

**Why each important field exists**

| Field | Why |
| --- | --- |
| `Task.id` generated by the client | An optimistic create has its real id from the first millisecond, so there is no temporary id to remap. |
| `DisplayedTask` for an optimistic create | Before the server responds, the overlay materializes the mutation as a displayed task with `version`, `createdAt` and `updatedAt` set to `null` and `pendingCreate: true`. Within the same priority, pending creates are ordered after confirmed tasks in pending-queue order, so no client clock is used. Confirmation replaces it with the canonical `Task`. |
| `Task.version` | Ignores older or equal data: absorbs echoes, late HTTP responses and out-of-order delivery. |
| `assigneeId` plus a fixed roster | Normalized; every member can be shown, including those with zero tasks. |
| No `order` field | Ordering is derived (priority, then creation time), which avoids collaborative reordering entirely. |
| No tombstones (hard delete) | "An update never creates" already prevents zombie tasks. Tombstones are needed only for offline clients or undo. |
| `ServerEvent.task` as a full object | The client replaces the task under the version guard: idempotent and order-independent. Patches would have to be applied in exact order. |
| `ServerEvent.taskTitle` | The log stays correct after the task is renamed or deleted. |
| `ServerEvent.seq` and `epoch` | Detect a gap in the stream or a server restart, then resync. |
| `mutationId` | Idempotent retries on the server, and echo recognition on the client. |
| `actor` | The log can say "you", "server" or "another tab". |
| `patch` with absolute values only | Safe to replay any number of times. |
| Not in client state | Counts, groups, the displayed list and the editor draft. The first three are selectors; the draft is local to the editor. |

## 8. Sync protocol and consistency rules

The stream owns the sequence, the version guard owns task data, and HTTP responses only shortcut data. Keeping those three responsibilities separate is what makes every delivery order safe.

**Endpoints**

- `GET /api/events`: SSE. The first message is the `Snapshot`, followed by one `ServerEvent` per change, plus a heartbeat comment every 15 seconds so idle proxies do not cut the connection.
- `POST /api/mutations`: one `Mutation` in, one `MutationResult` out. A repeated `mutationId` returns the stored result without re-applying it.

**Write path**

1. A component calls an action (`updateTask(id, patch)`). The action validates with the shared schema, generates a `mutationId`, and dispatches `mutationQueued`. The overlay shows the change in the same render.
2. The sync layer sends queued mutations one at a time, in order. Parallel requests could reach the server out of order.
3. On success, `mutationConfirmed` always removes the matching pending entry in the same dispatch. It applies the canonical task only when its version is newer than confirmed state; if SSE already applied that version, the acknowledgement still clears the pending mutation without replacing or regressing data. `seq` does not move.
4. On a 4xx, `mutationRejected` removes the pending entry and adds a notice. The overlay falls back to confirmed state; concurrent server changes are untouched.
5. On a network error or timeout, the sync layer retries with backoff and the same `mutationId`. The server deduplicates.
6. The SSE echo arrives later. The version guard ignores its task data; the log and `seq` advance.

**Reducer rules**

| Action | Guard | Effect |
| --- | --- | --- |
| `snapshotReceived` | none | Replace all confirmed state (epoch, seq, tasks, members, events). Pending mutations stay and are re-overlaid. |
| `eventReceived` | epoch differs from confirmed | Ignore the event and request a resync. |
| `eventReceived` | `seq` ≤ confirmed `seq` | Duplicate: ignore. |
| `eventReceived` | `seq` > confirmed `seq` + 1 | Gap: ignore the event and request a resync. |
| `eventReceived` (created) | task absent | Insert the task. |
| `eventReceived` (updated) | task exists and `version` is greater | Replace the task. Otherwise ignore the data. An update never creates. |
| `eventReceived` (deleted) | none | Remove the task if present. |
| `eventReceived` (any accepted) | none | Append to the log (cap 50) and set confirmed `seq` to the event's `seq`. |
| `mutationConfirmed` | Always acknowledge; apply task data only when its version is greater than confirmed | Always remove the matching pending entry. Replace the task only under the version guard (or remove it for a delete). Never touches `seq`. |
| `mutationRejected` | none | Remove the pending entry, add a notice. |

**Why HTTP responses never advance `seq`.** `seq = N` means "every event up to N received, with no hole". A response knows its own event (say 10) but not event 9, which may still be in flight on the stream. Advancing to 10 would make event 9 look like a duplicate: a server change would be silently lost, and the user's own change would never reach the log.

**Why a gap means a resync, not a buffer.** SSE runs on one TCP connection, which already guarantees order and completeness within that connection. A gap can only come from a reconnection or a server bug, so a missing event will never arrive late. A snapshot is the only correct answer, and gap detection is a safety net behind "snapshot on every connect".

**Overlay (displayed state)**

Pending mutations are applied in queue order on top of confirmed tasks, with the shared `applyPatch`. A create adds a provisional `DisplayedTask`; it does not invent server-owned metadata. An update merges its patch only if the task exists, so the overlay cannot resurrect a deleted task either. A delete removes the task. A pending local value therefore shadows the server's value for that field until the mutation is confirmed or rejected: the same rule Figma applies to unacknowledged property changes.

## 9. Edge cases

Every case maps to one rule and one intended test. The test names below are the names the implementation should use, so the table can become a test index.

| # | Case | Behaviour | Rule | Test |
| --- | --- | --- | --- | --- |
| E1 | Server changes a field I have pending | My value stays displayed; the server orders both writes | Overlay shadows pending fields | `overlay keeps pending value over server update` |
| E2 | Server changes another field of the same task | Both changes visible | Field-level patches merge | `concurrent edits to different fields both survive` |
| E3 | Two quick edits to the same field | Final value is the second edit | Queue sent serially | `serial queue preserves mutation order` |
| E4 | Stale or out-of-order event | Ignored | Version guard | `ignores event with older or equal version` |
| E5 | Echo of my own change | Ignored for data, logged once | Version guard + seq | `echo after confirmation is a no-op for data` |
| E6 | HTTP response arrives before the SSE event | Confirmed immediately, logged when the event arrives | Response never moves seq | `http response before event keeps seq and log correct` |
| E7 | SSE event arrives before the HTTP response | No flicker; late response ignored | Version guard | `late http response does not regress task` |
| E8 | I delete while the server edits | Task stays hidden; both changes logged | Delete wins | `pending delete hides task through server update` |
| E9 | Late update for a deleted task | Task does not come back | An update never creates | `update event for unknown id does not resurrect` |
| E10 | Mock server targets a deleted task | Cannot happen | Chaos picks existing tasks only | `chaos only mutates existing tasks` |
| E11 | Remote client edits a deleted task | 404, that client rolls back | Server rejects unknown id | `mutation on deleted task returns NOT_FOUND` |
| E12 | Create then delete before confirmation | Both sent in order; task never shown again | Client ids + serial queue | `create then delete before ack converges` |
| E13 | Task open in the editor is deleted | Editor shows "task deleted" | Lookup by `selectedTaskId` | `editor shows deleted state when task disappears` |
| E14 | Server rejects my change | Value returns; notice shown; other changes kept | Drop pending entry only | `rejection rolls back only the rejected mutation` |
| E15 | Timeout: unknown whether applied | Retried; applied once | Idempotent `mutationId` | `retry with same mutationId applies once` |
| E16 | SSE disconnects | Reconnects; snapshot; pending re-overlaid | Snapshot on connect | `reconnect snapshot preserves pending mutations` |
| E17 | Gap in the sequence | Resync | seq gap detection | `sequence gap triggers resync` |
| E18 | Server restarts (versions reset) | Confirmed state replaced | Epoch change | `epoch change discards confirmed state` |
| E19 | Snapshot arrives while mutations are pending | Pending replayed safely | Absolute patches | `snapshot rebase replays pending idempotently` |
| E20 | Server changes the field I am editing | "Changed remotely" badge; draft kept | Draft tracks starting values | `draft flags remote change on touched field` |
| E21 | Server changes a field I am not editing | Updates live in the editor | Untouched fields follow store | `draft follows remote change on untouched field` |
| E22 | Empty or invalid title | Rejected inline and by the server | Shared schema | `rejects empty title on client and server` |
| E23 | Summary computed on displayed vs confirmed | Displayed, so list and summary always agree | Selectors read the overlay | `derived counts always match displayed list` (property-based) |
| E24 | Status or member with zero tasks | Shown with 0 | Fixed enums and roster | `summary shows zero counts` |
| E25 | Task with no assignee | Shown under Unassigned | Explicit group | `unassigned tasks grouped explicitly` |
| E26 | Two tabs open | Each converges; log shows the other tab | Distinct `clientId` | `two clients converge under chaos` |
| E27 | Log grows without bound | Capped at 50 | Ring buffer | `activity log is capped` |
| E28 | Ordering by client clocks | Never used | Server seq and timestamps only | Covered by E4 to E7 |

## 10. Failure handling

The client keeps working through every failure below and recovers without a refresh. The user can always see when the board is not live.

| Failure | Behaviour | Rationale |
| --- | --- | --- |
| Server down at startup | Indicator shows "connecting"; the board stays empty with a message; `EventSource` keeps retrying. | Nothing confirmed exists yet, so showing a fake board would mislead. |
| Server down mid-session | Indicator shows "reconnecting". The board stays usable; edits queue and display optimistically. On return: snapshot, then the queue is sent. | The user's work is never lost to a short outage. |
| Writes slow (injected latency) | Edits still render instantly; log entries show "saving…" until confirmed. | Demonstrates that responsiveness does not depend on the network. |
| Writes fail (injected 5xx or network error) | Retry with exponential backoff and the same `mutationId`. Later mutations wait behind it to keep order. | Idempotency makes retrying safe; order must be preserved. |
| Write rejected (4xx) | No retry. The pending entry is dropped, the value rolls back, a notice explains. | Retrying a refusal cannot succeed. |
| SSE silent but open | The 15-second heartbeat keeps intermediaries from closing it; `EventSource` reconnects if the connection drops. | Proxies cut idle connections. |
| Server restarts | New epoch: confirmed state replaced by the snapshot; pending mutations re-sent and deduplicated where already applied. | Versions restart from 1, so old versions must not be trusted. |
| Duplicate or out-of-order delivery | Absorbed by the seq and version guards. | See sections 8 and 9. |
| Retry budget exhausted | After 5 attempts, the mutation is dropped as rejected, with a notice. | Avoids a queue blocked forever behind one poisoned mutation. |

## 11. Technology stack

TypeScript end to end, with as few dependencies as possible: each one either removes real code or is the standard tool for its job.

| Layer | Choice | Why | Rejected |
| --- | --- | --- | --- |
| Language | TypeScript, `strict` | One set of types shared by client and server | Plain JavaScript |
| Frontend | React 19 + Vite | React is preferred by the brief; Vite gives instant dev startup | Next.js (server rendering not needed) |
| State | Custom store + `useSyncExternalStore` | Full control of overlay rules; tear-free; about 40 lines | TanStack Query, Redux Toolkit, Context (ADR-9) |
| Derived data | `reselect` (`createSelector`) | Standard memoization; stable references | Hand-rolled caches |
| Validation | `zod`, in `shared/` | One schema for client feedback and server enforcement | Duplicated checks |
| Server | Node.js 22 LTS + Express | SSE is a few lines on a plain response; minimal surface | Fastify (fine, but no gain here), NestJS (ceremony) |
| Push transport | Server-Sent Events | One-way, built-in reconnect, plain HTTP | WebSocket, polling (ADR-5) |
| IDs | `crypto.randomUUID()` | Built into browsers and Node; no dependency | `uuid` package |
| Tests | Vitest | One runner for client and server; fast; TS native | Jest |
| Property tests | `fast-check` | Random sequences to prove derived-data invariants | Hand-written examples only |
| Component tests | Testing Library + jsdom | Tests behaviour, not implementation | Enzyme, snapshot tests |
| Integration | Real server in-process + `eventsource` package in Node | Convergence test against the real protocol | Mocked transport only |
| Dev tooling | npm workspaces + `concurrently` | `npm run dev` starts server and client | Docker (unnecessary for a local Node app) |
| Styling | Plain CSS modules | No UI library to explain | Component libraries |

Vite proxies `/api` to the server (port 3001), so the browser sees one origin and no CORS configuration is needed.

## 12. Code structure

Pure logic sits at the centre and effects (network, React, timers) at the edges. Each consistency rule lives in exactly one file.

```
task-board/
├── package.json            # npm workspaces; "dev" and "test" scripts
├── shared/
│   ├── types.ts
│   ├── validation.ts       # zod schemas
│   └── applyPatch.ts       # the one function that applies a mutation
├── server/
│   ├── domain.ts           # applyMutation(state, mutation): pure
│   ├── chaos.ts            # random mutator, injected latency and failures, seeded RNG
│   ├── broadcaster.ts      # open SSE connections
│   └── http.ts             # routes: the only file that speaks HTTP
└── web/
    ├── core/               # pure: no React, no network
    │   ├── reducer.ts
    │   ├── overlay.ts
    │   ├── selectors.ts
    │   └── draft.ts
    ├── sync/
    │   └── syncClient.ts   # SSE + serial send queue: the only network code
    ├── store/
    │   └── store.ts        # store, useStore(selector), business actions
    └── components/         # TaskList, TaskEditor, SummaryPanel, AssigneeView, ActivityLog
```

**Where each rule lives**

| Rule | Module |
| --- | --- |
| Field patch semantics, validation | `shared/applyPatch.ts`, `shared/validation.ts` |
| Ordering, versions, dedup by `mutationId`, 404 on unknown id | `server/domain.ts` |
| Snapshot first on the stream, heartbeat | `server/http.ts` |
| Mutate existing tasks only | `server/chaos.ts` |
| seq, version and epoch guards; "an update never creates"; HTTP never moves seq | `web/core/reducer.ts` |
| Confirmed + pending = displayed | `web/core/overlay.ts` |
| Counts, groups, sorting, selected task, log view | `web/core/selectors.ts` |
| Touched fields and "changed remotely" | `web/core/draft.ts` |
| Serial sending, retry with backoff, resync requests | `web/sync/syncClient.ts` |
| Components never touch the network | Enforced by imports: `components/` imports only `store/` |

The sync client receives its transport (`fetch`, `EventSource`) as a parameter, so tests can plug in the real in-process server or a fake one.

## 13. Testing strategy

Most tests target pure functions, so they are fast and deterministic. A few prove the system end to end.

| Level | What it proves | Scope |
| --- | --- | --- |
| Reducer unit tests | Each edge case E1 to E28 behaves as specified | One test per row of section 9, named as in the table |
| Property-based test | Derived data never disagrees with the displayed list | `fast-check` generates hundreds of random sequences of events, mutations, confirmations and rejections. After every step: status counts sum to the task count, each count matches a filter of the list, every task sits in exactly one assignee group |
| Server domain tests | Ordering and idempotency on the authority side | Versions and seq increase by one per write; a repeated `mutationId` returns the same result; unknown ids return `NOT_FOUND`; invalid patches return `INVALID` |
| Convergence test | The protocol works as a whole | Real server in-process, chaos on with a fixed seed, two sync clients making concurrent edits. Once activity stops, both displayed states equal the server state |
| Component tests | The wiring from store to screen | Two or three: a status change in the list updates the summary in the same render; a deleted selected task shows the deleted state in the editor |

Not tested on purpose: styling, and the exact layout of components. These change often and say nothing about consistency.

`npm test` will run everything. Chaos uses a seeded random generator, so a failing convergence run can be reproduced exactly.

## 14. Scope: now versus with more time

The implementation should build the consistency core completely and keep everything else minimal. Work is ordered from the centre out, so if time runs short, the cut falls on the outer layers, never on the model.

**Implementation order and priority**

| Step | Work | Priority |
| --- | --- | --- |
| 1 | `shared/`: types, zod schemas, `applyPatch` | Must |
| 2 | `server/domain.ts` + domain tests | Must |
| 3 | `web/core/` reducer, overlay, selectors + edge-case tests E1 to E19 | Must |
| 4 | Property-based test on derived data | Must |
| 5 | `server/http.ts`, broadcaster, chaos (SSE with snapshot first, heartbeat) | Must |
| 6 | `web/sync/syncClient.ts`: serial queue, retry, resync | Must |
| 7 | Store, actions and the five components (minimal styling) | Must |
| 8 | README: run instructions, state-management approach, trade-offs, AI usage note | Must |
| 9 | Editor draft with "changed remotely" badge (E20, E21) | Should |
| 10 | Convergence test with two clients | Should |
| 11 | Component tests | Should |
| 12 | Connection indicator, notices, injected latency and failure flags | Could |

**With more time** (designed or noted, deliberately not built)

| Item | Why it waits | What it would take |
| --- | --- | --- |
| Offline persistence of the pending queue | Non-goal for a mock-server demo | IndexedDB queue, tombstones on the server |
| Strict concurrency with conflict UI | LWW is enough for short fields | `baseVersion` on mutations, 409, a resolve dialog |
| Replay from `Last-Event-ID` | Snapshots are cheap at this size | Server keeps the event log; resume from seq |
| Undo and redo | Not in the brief | Inverse mutations stored with each pending entry |
| Presence (who is viewing or editing) | Not in the brief | Ephemeral channel; WebSocket becomes worth it |
| Manual ordering | Avoided by deriving order | Fractional indexing |
| Durable storage | Brief allows a mock server | SQLite tables for tasks and events |
| Multi-instance server | Single process is enough locally | Pub/sub fan-out (Postgres LISTEN/NOTIFY or Redis) and a shared seq |
| Large boards | Hundreds of tasks render fine | List virtualization, paginated snapshots |
| End-to-end tests | Covered by the convergence test | Playwright with two browser contexts |

## 15. Open questions

Each question has a default specified in this design, so none of them blocks the work.

| Question for the product owner | Default taken |
| --- | --- |
| When my edit is overwritten by a concurrent one on the same field, should I be told explicitly? | The log shows both changes; no extra alert. |
| Should a delete win over a concurrent edit, or ask for confirmation? | Delete wins. |
| Should the simulated server also create and delete tasks? | Updates only by default; creates and deletes behind a flag. |
| How much history should the activity log keep? | The last 50 events. |
| Should members with no tasks appear in the assignee view? | Yes, every roster member is shown. |

## Sources

- [How Figma's multiplayer technology works](https://madebyevan.com/figma/how-figmas-multiplayer-technology-works/): server-ordered, per-property last-writer-wins.
- [Reverse engineering Linear's sync engine](https://github.com/wzhudev/reverse-linear-sync-engine): `lastSyncId` and delta packets.
- [Replicache: local mutations](https://doc.replicache.dev/byob/local-mutations): pending mutations replayed on server state, like a git rebase.
- [Basedash: how 97 Replicache subscriptions stalled our dashboard editor](https://www.basedash.com/blog/how-97-replicache-subscriptions-stalled-our-dashboard-editor): the snap-back bug when confirmation and stream race.
