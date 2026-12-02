import { useEffect, useState } from 'react'
import { useBoardStore } from '../store'
import type { Priority, Status } from '../types'

export function TaskEditor() {
  const tasks = useBoardStore((state) => state.tasks)
  const members = useBoardStore((state) => state.members)
  const selectedTaskId = useBoardStore((state) => state.selectedTaskId)
  const updateTask = useBoardStore((state) => state.updateTask)
  const deleteTask = useBoardStore((state) => state.deleteTask)
  const task = tasks.find((candidate) => candidate.id === selectedTaskId)
  const [titleDraft, setTitleDraft] = useState('')

  useEffect(() => {
    setTitleDraft(task?.title ?? '')
  }, [task?.id, task?.title])

  if (selectedTaskId === null) {
    return (
      <section className="panel editor-panel" aria-labelledby="editor-heading">
        <p className="eyebrow">Details</p>
        <h2 id="editor-heading">Editor</h2>
        <p className="empty-state">Select a task to edit.</p>
      </section>
    )
  }

  if (!task) {
    return (
      <section className="panel editor-panel" aria-labelledby="editor-heading">
        <p className="eyebrow">Details</p>
        <h2 id="editor-heading">Editor</h2>
        <p className="empty-state">This task was deleted.</p>
      </section>
    )
  }

  function commitTitle() {
    if (!task) {
      return
    }

    const title = titleDraft.trim()

    if (!title) {
      setTitleDraft(task.title)
      return
    }

    if (title !== task.title) {
      void updateTask(task.id, { title })
    }
  }

  return (
    <section className="panel editor-panel" aria-labelledby="editor-heading">
      <p className="eyebrow">Details</p>
      <h2 id="editor-heading">Editor</h2>

      <div className="editor-fields">
        <label>
          Title
          <input
            value={titleDraft}
            onBlur={commitTitle}
            onChange={(event) => setTitleDraft(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur()
              }
            }}
          />
        </label>

        <label>
          Assignee
          <select
            value={task.assigneeId ?? ''}
            onChange={(event) =>
              void updateTask(task.id, {
                assigneeId: event.currentTarget.value || null,
              })
            }
          >
            <option value="">Unassigned</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Status
          <select
            value={task.status}
            onChange={(event) =>
              void updateTask(task.id, {
                status: event.currentTarget.value as Status,
              })
            }
          >
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
          </select>
        </label>

        <label>
          Priority
          <select
            value={task.priority}
            onChange={(event) =>
              void updateTask(task.id, {
                priority: event.currentTarget.value as Priority,
              })
            }
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
      </div>

      <button
        className="danger-button"
        type="button"
        onClick={() => void deleteTask(task.id)}
      >
        Delete task
      </button>
    </section>
  )
}
