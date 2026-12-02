import { assigneeGroups, sortedTasks } from '../selectors'
import { useBoardStore } from '../store'

export function AssigneeView() {
  const tasks = useBoardStore((state) => state.tasks)
  const members = useBoardStore((state) => state.members)
  const groups = assigneeGroups(tasks, members)

  return (
    <section className="panel assignee-panel" aria-labelledby="assignee-heading">
      <p className="eyebrow">Workload</p>
      <h2 id="assignee-heading">By assignee</h2>

      <div className="assignee-groups">
        {groups.map((group) => (
          <article
            className="assignee-group"
            key={group.assigneeId ?? 'unassigned'}
          >
            <header>
              <h3>{group.name}</h3>
              <span className="count-badge">{group.tasks.length}</span>
            </header>
            {group.tasks.length === 0 ? (
              <p className="empty-state compact-empty">No tasks</p>
            ) : (
              <ul>
                {sortedTasks(group.tasks).map((task) => (
                  <li key={task.id}>
                    <span>{task.title}</span>
                    <span className={`status-dot status-${task.status}`}>
                      {task.status.replace('_', ' ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}
