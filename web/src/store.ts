import { create } from 'zustand'
import {
  createTask as createTaskRequest,
  deleteTask as deleteTaskRequest,
  updateTask as updateTaskRequest,
} from './api'
import { seedActivities, seedMembers, seedTasks } from './seed'
import type {
  Activity,
  BoardSnapshot,
  BoardState,
  Task,
  TaskPatch,
} from './types'

const activityFields: Activity['field'][] = [
  'title',
  'assigneeId',
  'status',
  'priority',
]

function prependActivities(
  current: Activity[],
  additions: Activity[],
): Activity[] {
  return [...additions, ...current].slice(0, 50)
}

function makeActivity(
  task: Task,
  field: Activity['field'],
  previousValue: string | null,
  nextValue: string | null,
  at: string,
): Activity {
  return {
    id: crypto.randomUUID(),
    at,
    actor: 'user',
    taskId: task.id,
    taskTitle: task.title,
    field,
    previousValue,
    nextValue,
  }
}

export const useBoardStore = create<BoardState>((set) => ({
  tasks: seedTasks.map((task) => ({ ...task })),
  members: seedMembers.map((member) => ({ ...member })),
  activities: [...seedActivities],
  selectedTaskId: null,
  status: 'live',
  writesInFlight: 0,

  selectTask: (taskId) => set({ selectedTaskId: taskId }),

  applyServerSnapshot: (snapshot: BoardSnapshot) =>
    set((state) => {
      if (state.writesInFlight > 0) {
        return state
      }

      return {
        tasks: snapshot.tasks,
        members: snapshot.members,
        activities: snapshot.activities.slice(0, 50),
      }
    }),

  createTask: async (title) => {
    const trimmedTitle = title.trim()

    if (!trimmedTitle) {
      return
    }

    const createdAt = new Date().toISOString()
    const task: Task = {
      id: crypto.randomUUID(),
      title: trimmedTitle,
      assigneeId: null,
      status: 'todo',
      priority: 'medium',
      createdAt,
    }
    const activity = makeActivity(
      task,
      'title',
      null,
      task.title,
      createdAt,
    )

    set((state) => ({
      tasks: [...state.tasks, task],
      activities: prependActivities(state.activities, [activity]),
      selectedTaskId: task.id,
      writesInFlight: state.writesInFlight + 1,
    }))

    try {
      const snapshot = await createTaskRequest(trimmedTitle)
      const createdActivity = snapshot.activities.find(
        (candidate) =>
          candidate.actor === 'user' &&
          candidate.field === 'title' &&
          candidate.previousValue === null &&
          candidate.nextValue === trimmedTitle,
      )

      set({
        tasks: snapshot.tasks,
        activities: snapshot.activities,
        selectedTaskId: createdActivity?.taskId ?? task.id,
        status: 'live',
      })
    } catch {
      set({ status: 'offline' })
    } finally {
      set((state) => ({
        writesInFlight: Math.max(0, state.writesInFlight - 1),
      }))
    }
  },

  updateTask: async (taskId, patch) => {
    if (patch.title !== undefined && !patch.title.trim()) {
      return
    }

    const normalizedPatch: TaskPatch = {
      ...patch,
      ...(patch.title === undefined ? {} : { title: patch.title.trim() }),
    }

    let shouldWrite = false

    set((state) => {
      const task = state.tasks.find((candidate) => candidate.id === taskId)

      if (!task) {
        return state
      }

      let nextTask = task
      const changes: Array<{
        field: Activity['field']
        previousValue: string | null
        nextValue: string | null
      }> = []

      for (const field of activityFields) {
        const nextValue = normalizedPatch[field]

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
        return state
      }

      shouldWrite = true
      const at = new Date().toISOString()
      const activities = changes.map((change) =>
        makeActivity(
          nextTask,
          change.field,
          change.previousValue,
          change.nextValue,
          at,
        ),
      )

      return {
        tasks: state.tasks.map((candidate) =>
          candidate.id === taskId ? nextTask : candidate,
        ),
        activities: prependActivities(state.activities, activities),
        writesInFlight: state.writesInFlight + 1,
      }
    })

    if (!shouldWrite) {
      return
    }

    try {
      const snapshot = await updateTaskRequest(taskId, normalizedPatch)
      set({
        tasks: snapshot.tasks,
        activities: snapshot.activities,
        status: 'live',
      })
    } catch {
      set({ status: 'offline' })
    } finally {
      set((state) => ({
        writesInFlight: Math.max(0, state.writesInFlight - 1),
      }))
    }
  },

  deleteTask: async (taskId) => {
    let shouldWrite = false

    set((state) => {
      const task = state.tasks.find((candidate) => candidate.id === taskId)

      if (!task) {
        return state
      }

      shouldWrite = true
      const activity = makeActivity(
        task,
        'title',
        task.title,
        null,
        new Date().toISOString(),
      )

      return {
        tasks: state.tasks.filter((candidate) => candidate.id !== taskId),
        activities: prependActivities(state.activities, [activity]),
        writesInFlight: state.writesInFlight + 1,
      }
    })

    if (!shouldWrite) {
      return
    }

    try {
      const snapshot = await deleteTaskRequest(taskId)
      set({
        tasks: snapshot.tasks,
        activities: snapshot.activities,
        status: 'live',
      })
    } catch {
      set({ status: 'offline' })
    } finally {
      set((state) => ({
        writesInFlight: Math.max(0, state.writesInFlight - 1),
      }))
    }
  },
}))
