import { assigneeGroups, statusCounts } from '../selectors'
import { useBoardStore } from '../store'

export function SummaryPanel() {
  const tasks = useBoardStore((state) => state.tasks)
  const members = useBoardStore((state) => state.members)
  const counts = statusCounts(tasks)
  const groups = assigneeGroups(tasks, members)

  return (
    <section className="panel summary-panel" aria-labelledby="summary-heading">
      <p className="eyebrow">At a glance</p>
      <h2 id="summary-heading">Summary</h2>

      <dl className="summary-list">
        <div>
          <dt>To do</dt>
          <dd>{counts.todo}</dd>
        </div>
        <div>
          <dt>In progress</dt>
          <dd>{counts.in_progress}</dd>
        </div>
        <div>
          <dt>Done</dt>
          <dd>{counts.done}</dd>
        </div>
      </dl>

      <h3>By assignee</h3>
      <dl className="summary-list assignee-counts">
        {groups.map((group) => (
          <div key={group.assigneeId ?? 'unassigned'}>
            <dt>{group.name}</dt>
            <dd>{group.tasks.length}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
