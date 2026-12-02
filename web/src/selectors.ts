import type { Member, Priority, Status, Task } from './types'

const priorityRank: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
}

export type StatusCounts = Record<Status, number>

export type AssigneeGroup = {
  assigneeId: string | null
  name: string
  tasks: Task[]
}

export function sortedTasks(tasks: readonly Task[]): Task[] {
  return [...tasks].sort((left, right) => {
    const priorityDifference =
      priorityRank[left.priority] - priorityRank[right.priority]

    if (priorityDifference !== 0) {
      return priorityDifference
    }

    return left.createdAt.localeCompare(right.createdAt)
  })
}

export function statusCounts(tasks: readonly Task[]): StatusCounts {
  return tasks.reduce<StatusCounts>(
    (counts, task) => {
      counts[task.status] += 1
      return counts
    },
    {
      todo: 0,
      in_progress: 0,
      done: 0,
    },
  )
}

export function assigneeGroups(
  tasks: readonly Task[],
  members: readonly Member[],
): AssigneeGroup[] {
  const memberIds = new Set(members.map((member) => member.id))
  const groups = members.map<AssigneeGroup>((member) => ({
    assigneeId: member.id,
    name: member.name,
    tasks: [],
  }))
  const unassigned: AssigneeGroup = {
    assigneeId: null,
    name: 'Unassigned',
    tasks: [],
  }
  const groupsById = new Map(
    groups.map((group) => [group.assigneeId, group] as const),
  )

  for (const task of tasks) {
    const assigneeId =
      task.assigneeId !== null && memberIds.has(task.assigneeId)
        ? task.assigneeId
        : null
    const group = assigneeId === null ? unassigned : groupsById.get(assigneeId)

    group?.tasks.push(task)
  }

  return [...groups, unassigned]
}
