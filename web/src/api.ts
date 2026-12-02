import type { BoardSnapshot, TaskPatch } from './types'

async function requestBoard(
  path: string,
  options?: RequestInit,
): Promise<BoardSnapshot> {
  const response = await fetch(path, options)

  if (!response.ok) {
    let message = `Request failed with ${response.status}`

    try {
      const body = (await response.json()) as { error?: unknown }
      if (typeof body.error === 'string') {
        message = body.error
      }
    } catch {
      // Keep the status-based message when the response is not JSON.
    }

    throw new Error(message)
  }

  return (await response.json()) as BoardSnapshot
}

function jsonRequest(method: 'POST' | 'PATCH', body: unknown): RequestInit {
  return {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  }
}

export function getBoard(): Promise<BoardSnapshot> {
  return requestBoard('/api/board')
}

export function createTask(title: string): Promise<BoardSnapshot> {
  return requestBoard('/api/tasks', jsonRequest('POST', { title }))
}

export function updateTask(
  taskId: string,
  patch: TaskPatch,
): Promise<BoardSnapshot> {
  return requestBoard(
    `/api/tasks/${encodeURIComponent(taskId)}`,
    jsonRequest('PATCH', patch),
  )
}

export function deleteTask(taskId: string): Promise<BoardSnapshot> {
  return requestBoard(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: 'DELETE',
  })
}
