import { beforeEach, expect, test } from 'vitest'
import { createTask, getBoard, resetBoard } from './board.js'

beforeEach(() => {
  resetBoard()
})

test('server rejects an empty title', () => {
  const result = createTask('   ')

  expect(result.status).toBe(400)
  expect(result.body).toEqual({ error: 'Title is required' })
  expect(getBoard().tasks).toHaveLength(4)
})
