import { sortedTasks } from '../selectors'
import { useBoardStore } from '../store'
import type { Status } from '../types'

const statusLabels: Record<Status, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
}

export function TaskList() {
  const tasks = useBoardStore((state) => state.tasks)
  const members = useBoardStore((state) => state.members)
  const selectedTaskId = useBoardStore((state) => state.selectedTaskId)
  const selectTask = useBoardStore((state) => state.selectTask)
  const updateTask = useBoardStore((state) => state.updateTask)
  const deleteTask = useBoardStore((state) => state.deleteTask)
  const orderedTasks = sortedTasks(tasks)
  const memberNames = new Map(
    members.map((member) => [member.id, member.name] as const),
  )

  return (
    <section className="panel task-list" aria-labelledby="task-list-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">All work</p>
          <h2 id="task-list-heading">Tasks</h2>
        </div>
        <span className="count-badge">{tasks.length}</span>
      </div>

      <ul className="task-rows">
        {orderedTasks.map((task) => (
          <li
            className={
              task.id === selectedTaskId
                ? `task-row selected priority-${task.priority}`
                : `task-row priority-${task.priority}`
            }
            key={task.id}
            onClick={() => selectTask(task.id)}
          >
            <div className="task-copy">
              <button
                className="task-title"
                type="button"
                onClick={() => selectTask(task.id)}
              >
                {task.title}
              </button>
              <span>
                {task.assigneeId
                  ? (memberNames.get(task.assigneeId) ?? 'Unassigned')
                  : 'Unassigned'}
                {' · '}
                <span className={`priority priority-${task.priority}`}>
                  {task.priority}
                </span>
              </span>
            </div>

            <div
              className="task-actions"
              onClick={(event) => event.stopPropagation()}
            >
              <label className="sr-only" htmlFor={`status-${task.id}`}>
                Status for {task.title}
              </label>
              <select
                id={`status-${task.id}`}
                value={task.status}
                onChange={(event) =>
                  void updateTask(task.id, {
                    status: event.currentTarget.value as Status,
                  })
                }
              >
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <button
                className="danger-button compact-button"
                type="button"
                onClick={() => void deleteTask(task.id)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
