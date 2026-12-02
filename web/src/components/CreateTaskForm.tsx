import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useBoardStore } from '../store'
import type { Priority, Status } from '../types'

const statuses: Array<{ value: Status; label: string }> = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
]

const priorities: Array<{ value: Priority; label: string }> = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

export function CreateTaskForm() {
  const createTask = useBoardStore((state) => state.createTask)
  const updateTask = useBoardStore((state) => state.updateTask)
  const deleteTask = useBoardStore((state) => state.deleteTask)
  const selectTask = useBoardStore((state) => state.selectTask)
  const members = useBoardStore((state) => state.members)
  const tasks = useBoardStore((state) => state.tasks)
  const selectedTaskId = useBoardStore((state) => state.selectedTaskId)
  const titleId = useId()
  const titleRef = useRef<HTMLInputElement>(null)
  const creatingLock = useRef(false)
  const closeRef = useRef<() => void>(() => {})
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [assigneeId, setAssigneeId] = useState<string | null>(null)
  const [status, setStatus] = useState<Status>('todo')
  const [priority, setPriority] = useState<Priority>('medium')
  const [error, setError] = useState<string | null>(null)
  const editing = tasks.find((task) => task.id === selectedTaskId) ?? null
  const open = creating || selectedTaskId !== null

  useEffect(() => {
    if (selectedTaskId && !creatingLock.current) {
      setCreating(false)
    }
  }, [selectedTaskId])

  useEffect(() => {
    if (!creating && editing) {
      setTitle(editing.title)
      setError(null)
    }
  }, [creating, editing?.id, editing?.title])

  useEffect(() => {
    if (!open) {
      return
    }

    titleRef.current?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeRef.current()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, creating, editing?.id])

  function resetDraft() {
    setTitle('')
    setAssigneeId(null)
    setStatus('todo')
    setPriority('medium')
    setError(null)
  }

  function commitTitle() {
    if (!editing) {
      return
    }

    const nextTitle = title.trim()

    if (!nextTitle) {
      setTitle(editing.title)
      return
    }

    if (nextTitle !== editing.title) {
      void updateTask(editing.id, { title: nextTitle })
    }
  }

  function closePanel() {
    if (!creating) {
      commitTitle()
    }

    setCreating(false)
    selectTask(null)
  }

  closeRef.current = closePanel

  function openCreate() {
    resetDraft()
    setCreating(true)
    selectTask(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!creating) {
      commitTitle()
      return
    }

    const trimmedTitle = title.trim()

    if (!trimmedTitle) {
      setError('Title is required.')
      titleRef.current?.focus()
      return
    }

    creatingLock.current = true

    try {
      await createTask(trimmedTitle)

      const created = useBoardStore
        .getState()
        .tasks.find((task) => task.id === useBoardStore.getState().selectedTaskId)

      if (created && created.title === trimmedTitle) {
        const patch: {
          assigneeId?: string | null
          status?: Status
          priority?: Priority
        } = {}

        if (assigneeId) {
          patch.assigneeId = assigneeId
        }

        if (status !== 'todo') {
          patch.status = status
        }

        if (priority !== 'medium') {
          patch.priority = priority
        }

        if (Object.keys(patch).length > 0) {
          await updateTask(created.id, patch)
        }
      }

      selectTask(null)
      resetDraft()
      setCreating(false)
    } finally {
      creatingLock.current = false
    }
  }

  const currentAssignee = creating ? assigneeId : (editing?.assigneeId ?? null)
  const currentStatus = creating ? status : (editing?.status ?? 'todo')
  const currentPriority = creating ? priority : (editing?.priority ?? 'medium')

  function chooseAssignee(nextAssignee: string | null) {
    if (creating) {
      setAssigneeId(nextAssignee)
      return
    }

    if (editing && nextAssignee !== editing.assigneeId) {
      void updateTask(editing.id, { assigneeId: nextAssignee })
    }
  }

  function chooseStatus(nextStatus: Status) {
    if (creating) {
      setStatus(nextStatus)
      return
    }

    if (editing && nextStatus !== editing.status) {
      void updateTask(editing.id, { status: nextStatus })
    }
  }

  function choosePriority(nextPriority: Priority) {
    if (creating) {
      setPriority(nextPriority)
      return
    }

    if (editing && nextPriority !== editing.priority) {
      void updateTask(editing.id, { priority: nextPriority })
    }
  }

  return (
    <>
      <button
        className={creating ? 'new-task-trigger is-open' : 'new-task-trigger'}
        type="button"
        aria-expanded={creating}
        aria-controls="task-panel"
        onClick={openCreate}
      >
        <span className="new-task-plus" aria-hidden="true">
          +
        </span>
        New task
      </button>

      {open ? (
        <div className="composer-root">
          <button
            className="composer-backdrop"
            type="button"
            aria-label="Close task panel"
            onClick={closePanel}
          />
          <form
            className="composer-panel"
            id="task-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="composer-heading"
            onSubmit={(event) => void handleSubmit(event)}
          >
            <div className="composer-heading">
              <h2 id="composer-heading">{creating ? 'New task' : 'Edit task'}</h2>
              <button className="composer-close" type="button" onClick={closePanel}>
                Close
              </button>
            </div>

            {creating || editing ? (
              <>
                <label className="composer-title" htmlFor={titleId}>
                  Task
                  <input
                    id={titleId}
                    ref={titleRef}
                    placeholder="Task name"
                    value={title}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'create-error' : undefined}
                    onBlur={creating ? undefined : commitTitle}
                    onChange={(event) => {
                      setTitle(event.currentTarget.value)
                      if (error) {
                        setError(null)
                      }
                    }}
                    onKeyDown={(event) => {
                      if (!creating && event.key === 'Enter') {
                        event.currentTarget.blur()
                      }
                    }}
                  />
                </label>
                {error ? (
                  <p className="form-error" id="create-error">
                    {error}
                  </p>
                ) : null}

                <fieldset className="composer-field">
                  <legend>Assignee</legend>
                  <div className="composer-options">
                    <button
                      className={
                        currentAssignee === null ? 'choice is-selected' : 'choice'
                      }
                      type="button"
                      aria-pressed={currentAssignee === null}
                      onClick={() => chooseAssignee(null)}
                    >
                      Unassigned
                    </button>
                    {members.map((member) => (
                      <button
                        className={
                          currentAssignee === member.id
                            ? 'choice is-selected'
                            : 'choice'
                        }
                        key={member.id}
                        type="button"
                        aria-pressed={currentAssignee === member.id}
                        onClick={() => chooseAssignee(member.id)}
                      >
                        {member.name}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="composer-field">
                  <legend>Priority</legend>
                  <div className="composer-options">
                    {priorities.map((option) => (
                      <button
                        className={
                          currentPriority === option.value
                            ? 'choice is-selected'
                            : 'choice'
                        }
                        key={option.value}
                        type="button"
                        aria-pressed={currentPriority === option.value}
                        onClick={() => choosePriority(option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="composer-field">
                  <legend>Status</legend>
                  <div className="composer-options">
                    {statuses.map((option) => (
                      <button
                        className={
                          currentStatus === option.value
                            ? 'choice is-selected'
                            : 'choice'
                        }
                        key={option.value}
                        type="button"
                        aria-pressed={currentStatus === option.value}
                        onClick={() => chooseStatus(option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                {creating ? (
                  <button className="primary-button composer-submit" type="submit">
                    Add task
                  </button>
                ) : (
                  <button
                    className="danger-button composer-submit"
                    type="button"
                    onClick={() => {
                      if (!editing) {
                        return
                      }

                      void deleteTask(editing.id)
                      setCreating(false)
                      selectTask(null)
                    }}
                  >
                    Delete task
                  </button>
                )}
              </>
            ) : (
              <p className="empty-state">This task was deleted.</p>
            )}
          </form>
        </div>
      ) : null}
    </>
  )
}
