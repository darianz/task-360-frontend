import { useState, type FormEvent } from 'react'
import { useBoardStore } from '../store'

export function CreateTaskForm() {
  const createTask = useBoardStore((state) => state.createTask)
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!title.trim()) {
      setError('Title is required.')
      return
    }

    void createTask(title)
    setTitle('')
    setError(null)
  }

  return (
    <form className="create-form" onSubmit={handleSubmit}>
      <label htmlFor="new-task-title">New task</label>
      <div className="create-controls">
        <input
          id="new-task-title"
          placeholder="What needs to be done?"
          value={title}
          aria-describedby={error ? 'create-error' : undefined}
          aria-invalid={error ? true : undefined}
          onChange={(event) => {
            setTitle(event.currentTarget.value)
            if (error) {
              setError(null)
            }
          }}
        />
        <button className="primary-button" type="submit">
          Add task
        </button>
      </div>
      {error ? (
        <p className="form-error" id="create-error">
          {error}
        </p>
      ) : null}
    </form>
  )
}
