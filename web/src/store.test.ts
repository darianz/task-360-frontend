import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { seedMembers, seedTasks } from './seed'
import { assigneeGroups, sortedTasks, statusCounts } from './selectors'
import { useBoardStore } from './store'
import type { Activity, BoardSnapshot, Task } from './types'

const todoTask: Task = {
  id: 'test-task',
  title: 'Test the summary',
  assigneeId: null,
  status: 'todo',
  priority: 'medium',
  createdAt: '2026-12-02T08:00:00.000Z',
}

const fetchMock = vi.fn<typeof fetch>()

function jsonResponse(board: BoardSnapshot) {
  return new Response(JSON.stringify(board), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  useBoardStore.setState({
    tasks: seedTasks.map((task) => ({ ...task })),
    members: seedMembers.map((member) => ({ ...member })),
    activities: [],
    selectedTaskId: null,
    status: 'live',
    writesInFlight: 0,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('updating a task updates the derived summary', async () => {
  useBoardStore.setState({
    tasks: [{ ...todoTask }],
    members: [],
  })
  fetchMock.mockResolvedValue(
    jsonResponse({
      tasks: [{ ...todoTask, status: 'done' }],
      members: [],
      activities: [],
    }),
  )

  await useBoardStore
    .getState()
    .updateTask(todoTask.id, { status: 'done' })

  const state = useBoardStore.getState()

  expect(statusCounts(state.tasks).done).toBe(1)
  expect(state).not.toHaveProperty('statusCounts')
})

test('create and delete change every derived view', async () => {
  const createdTask: Task = {
    id: 'server-task',
    title: 'Draft launch plan',
    assigneeId: null,
    status: 'todo',
    priority: 'medium',
    createdAt: '2026-12-02T09:00:00.000Z',
  }
  const createdActivity: Activity = {
    id: 'activity-create',
    at: createdTask.createdAt,
    actor: 'user',
    taskId: createdTask.id,
    taskTitle: createdTask.title,
    field: 'title',
    previousValue: null,
    nextValue: createdTask.title,
  }
  const deletedActivity: Activity = {
    id: 'activity-delete',
    at: '2026-12-02T09:01:00.000Z',
    actor: 'user',
    taskId: createdTask.id,
    taskTitle: createdTask.title,
    field: 'title',
    previousValue: createdTask.title,
    nextValue: null,
  }

  fetchMock
    .mockResolvedValueOnce(
      jsonResponse({
        tasks: [...seedTasks, createdTask],
        members: seedMembers,
        activities: [createdActivity],
      }),
    )
    .mockResolvedValueOnce(
      jsonResponse({
        tasks: seedTasks,
        members: seedMembers,
        activities: [deletedActivity, createdActivity],
      }),
    )

  await useBoardStore.getState().createTask(createdTask.title)

  let state = useBoardStore.getState()
  let groups = assigneeGroups(state.tasks, state.members)

  expect(sortedTasks(state.tasks).map((task) => task.id)).toContain(
    createdTask.id,
  )
  expect(statusCounts(state.tasks)).toEqual({
    todo: 3,
    in_progress: 1,
    done: 1,
  })
  expect(
    groups
      .find((group) => group.assigneeId === null)
      ?.tasks.map((task) => task.id),
  ).toEqual(['t3', createdTask.id])
  expect(state.selectedTaskId).toBe(createdTask.id)
  expect(state.activities[0]?.id).toBe(createdActivity.id)

  await useBoardStore.getState().deleteTask(createdTask.id)

  state = useBoardStore.getState()
  groups = assigneeGroups(state.tasks, state.members)

  expect(sortedTasks(state.tasks).map((task) => task.id)).not.toContain(
    createdTask.id,
  )
  expect(
    Object.values(statusCounts(state.tasks)).reduce(
      (sum, count) => sum + count,
      0,
    ),
  ).toBe(seedTasks.length)
  expect(
    groups
      .find((group) => group.assigneeId === null)
      ?.tasks.map((task) => task.id),
  ).toEqual(['t3'])
  expect(state.selectedTaskId).toBe(createdTask.id)
  expect(state.activities[0]?.id).toBe(deletedActivity.id)
})

test('snapshot does not replace state while a write is in flight', () => {
  useBoardStore.setState({
    selectedTaskId: 't1',
    writesInFlight: 1,
  })

  useBoardStore.getState().applyServerSnapshot({
    tasks: [],
    members: [],
    activities: [],
  })

  const state = useBoardStore.getState()

  expect(state.tasks.map((task) => task.id)).toEqual(
    seedTasks.map((task) => task.id),
  )
  expect(state.members.map((member) => member.id)).toEqual(
    seedMembers.map((member) => member.id),
  )
  expect(state.selectedTaskId).toBe('t1')
})
