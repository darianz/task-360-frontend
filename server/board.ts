import { randomUUID } from 'node:crypto'
import type {
  Activity,
  BoardSnapshot,
  Member,
  Priority,
  Status,
  Task,
  TaskPatch,
} from '../web/src/types.js'

const seedMembers: Member[] = [
  { id: 'm1', name: 'Ada' },
  { id: 'm2', name: 'Grace' },
  { id: 'm3', name: 'Lin' },
]

const seedTasks: Task[] = [
  {
    id: 't1',
    title: 'Write the brief',
    assigneeId: 'm1',
    status: 'todo',
    priority: 'high',
    createdAt: '2026-12-02T08:00:00.000Z',
  },
  {
    id: 't2',
    title: 'Review the copy',
    assigneeId: 'm2',
    status: 'in_progress',
    priority: 'medium',
    createdAt: '2026-12-02T08:05:00.000Z',
  },
  {
    id: 't3',
    title: 'Ship the board',
    assigneeId: null,
    status: 'done',
    priority: 'low',
    createdAt: '2026-12-02T08:10:00.000Z',
  },
  {
    id: 't4',
    title: 'Fix the layout',
    assigneeId: 'm1',
    status: 'todo',
    priority: 'medium',
    createdAt: '2026-12-02T08:15:00.000Z',
  },
]

const statuses: Status[] = ['todo', 'in_progress', 'done']
const priorities: Priority[] = ['low', 'medium', 'high']
const patchFields: Activity['field'][] = [
  'title',
  'assigneeId',
  'status',
  'priority',
]

let tasks = seedTasks.map((task) => ({ ...task }))
let activities: Activity[] = []
const members = seedMembers.map((member) => ({ ...member }))

export type BoardMutationResult =
  | {
      status: 200
      body: BoardSnapshot
    }
  | {
      status: 400 | 404
      body: { error: string }
    }

function snapshot(): BoardSnapshot {
  return {
    tasks: tasks.map((task) => ({ ...task })),
    members: members.map((member) => ({ ...member })),
    activities: activities.map((activity) => ({ ...activity })),
  }
}

function makeActivity(
  task: Task,
  actor: Activity['actor'],
  field: Activity['field'],
  previousValue: string | null,
  nextValue: string | null,
  at: string,
): Activity {
  return {
    id: randomUUID(),
    at,
    actor,
    taskId: task.id,
    taskTitle: task.title,
    field,
    previousValue,
    nextValue,
  }
}

function prependActivities(nextActivities: Activity[]) {
  activities = [...nextActivities, ...activities].slice(0, 50)
}

function isStatus(value: unknown): value is Status {
  return typeof value === 'string' && statuses.includes(value as Status)
}

function isPriority(value: unknown): value is Priority {
  return typeof value === 'string' && priorities.includes(value as Priority)
}

function parsePatch(value: unknown):
  | { ok: true; patch: TaskPatch }
  | { ok: false; error: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, error: 'Invalid task patch' }
  }

  const input = value as Record<string, unknown>
  const patch: TaskPatch = {}

  if ('title' in input) {
    if (typeof input.title !== 'string' || !input.title.trim()) {
      return { ok: false, error: 'Title is required' }
    }
    patch.title = input.title.trim()
  }

  if ('assigneeId' in input) {
    if (
      input.assigneeId !== null &&
      (typeof input.assigneeId !== 'string' ||
        !members.some((member) => member.id === input.assigneeId))
    ) {
      return { ok: false, error: 'Invalid assignee' }
    }
    patch.assigneeId = input.assigneeId as string | null
  }

  if ('status' in input) {
    if (!isStatus(input.status)) {
      return { ok: false, error: 'Invalid status' }
    }
    patch.status = input.status
  }

  if ('priority' in input) {
    if (!isPriority(input.priority)) {
      return { ok: false, error: 'Invalid priority' }
    }
    patch.priority = input.priority
  }

  return { ok: true, patch }
}

function applyPatch(
  taskId: string,
  patch: TaskPatch,
  actor: Activity['actor'],
): BoardSnapshot {
  const taskIndex = tasks.findIndex((task) => task.id === taskId)
  const task = tasks[taskIndex]

  if (!task) {
    return snapshot()
  }

  let nextTask = task
  const changes: Array<{
    field: Activity['field']
    previousValue: string | null
    nextValue: string | null
  }> = []

  for (const field of patchFields) {
    const nextValue = patch[field]

    if (nextValue === undefined || nextValue === task[field]) {
      continue
    }

    changes.push({
      field,
      previousValue: task[field],
      nextValue,
    })
    nextTask = { ...nextTask, [field]: nextValue }
  }

  if (changes.length === 0) {
    return snapshot()
  }

  tasks = tasks.map((candidate) =>
    candidate.id === taskId ? nextTask : candidate,
  )

  const at = new Date().toISOString()
  prependActivities(
    changes.map((change) =>
      makeActivity(
        nextTask,
        actor,
        change.field,
        change.previousValue,
        change.nextValue,
        at,
      ),
    ),
  )

  return snapshot()
}

export function getBoard(): BoardSnapshot {
  return snapshot()
}

export function resetBoard(): BoardSnapshot {
  tasks = seedTasks.map((task) => ({ ...task }))
  activities = []
  return snapshot()
}

export function createTask(title: unknown): BoardMutationResult {
  if (typeof title !== 'string' || !title.trim()) {
    return {
      status: 400,
      body: { error: 'Title is required' },
    }
  }

  const at = new Date().toISOString()
  const task: Task = {
    id: randomUUID(),
    title: title.trim(),
    assigneeId: null,
    status: 'todo',
    priority: 'medium',
    createdAt: at,
  }

  tasks = [...tasks, task]
  prependActivities([
    makeActivity(task, 'user', 'title', null, task.title, at),
  ])

  return { status: 200, body: snapshot() }
}

export function updateTask(
  taskId: string,
  value: unknown,
): BoardMutationResult {
  if (!tasks.some((task) => task.id === taskId)) {
    return {
      status: 404,
      body: { error: 'Task not found' },
    }
  }

  const result = parsePatch(value)

  if (!result.ok) {
    return {
      status: 400,
      body: { error: result.error },
    }
  }

  return {
    status: 200,
    body: applyPatch(taskId, result.patch, 'user'),
  }
}

export function deleteTask(taskId: string): BoardMutationResult {
  const task = tasks.find((candidate) => candidate.id === taskId)

  if (!task) {
    return {
      status: 404,
      body: { error: 'Task not found' },
    }
  }

  tasks = tasks.filter((candidate) => candidate.id !== taskId)
  prependActivities([
    makeActivity(
      task,
      'user',
      'title',
      task.title,
      null,
      new Date().toISOString(),
    ),
  ])

  return { status: 200, body: snapshot() }
}

export function applyRandomUpdate(random = Math.random): BoardSnapshot {
  if (tasks.length === 0) {
    return snapshot()
  }

  const task = tasks[Math.floor(random() * tasks.length)] ?? tasks[0]
  const fields = ['status', 'priority', 'assigneeId'] as const
  const field = fields[Math.floor(random() * fields.length)] ?? fields[0]

  if (field === 'status') {
    const values = statuses.filter((status) => status !== task.status)
    const status = values[Math.floor(random() * values.length)] ?? values[0]
    return applyPatch(task.id, { status }, 'system')
  }

  if (field === 'priority') {
    const values = priorities.filter((priority) => priority !== task.priority)
    const priority = values[Math.floor(random() * values.length)] ?? values[0]
    return applyPatch(task.id, { priority }, 'system')
  }

  const assigneeIds = [null, ...members.map((member) => member.id)].filter(
    (assigneeId) => assigneeId !== task.assigneeId,
  )
  const assigneeId =
    assigneeIds[Math.floor(random() * assigneeIds.length)] ?? assigneeIds[0]

  return applyPatch(task.id, { assigneeId }, 'system')
}
