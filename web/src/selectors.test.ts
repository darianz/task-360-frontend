import { expect, test } from 'vitest'
import { seedMembers, seedTasks } from './seed'
import { assigneeGroups, statusCounts } from './selectors'

test('status counts include zeroes and sum to the task count', () => {
  const tasks = [seedTasks[0]]
  const counts = statusCounts(tasks)

  expect(counts).toEqual({
    todo: 1,
    in_progress: 0,
    done: 0,
  })
  expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(
    tasks.length,
  )
})

test('assignee groups include empty members and unassigned tasks', () => {
  const groups = assigneeGroups(seedTasks, seedMembers)
  const lin = groups.find((group) => group.assigneeId === 'm3')
  const unassigned = groups.find((group) => group.assigneeId === null)
  const groupedTaskIds = groups.flatMap((group) =>
    group.tasks.map((task) => task.id),
  )

  expect(groups.map((group) => group.name)).toEqual([
    'Ada',
    'Grace',
    'Lin',
    'Unassigned',
  ])
  expect(lin?.tasks).toEqual([])
  expect(unassigned?.tasks.map((task) => task.id)).toEqual(['t3'])
  expect(new Set(groupedTaskIds).size).toBe(seedTasks.length)
})
