import type { Activity, Member, Task } from './types'

export const seedMembers: Member[] = [
  { id: 'm1', name: 'Ada' },
  { id: 'm2', name: 'Grace' },
  { id: 'm3', name: 'Lin' },
]

export const seedTasks: Task[] = [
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

export const seedActivities: Activity[] = []
