import { useBoardStore } from '../store'
import type { Activity } from '../types'

const fieldLabels: Record<Activity['field'], string> = {
  title: 'title',
  assigneeId: 'assignee',
  status: 'status',
  priority: 'priority',
}

export function ActivityLog() {
  const activities = useBoardStore((state) => state.activities)
  const members = useBoardStore((state) => state.members)
  const memberNames = new Map(
    members.map((member) => [member.id, member.name] as const),
  )

  function formatValue(activity: Activity, value: string | null) {
    if (activity.field === 'assigneeId') {
      return value ? (memberNames.get(value) ?? value) : 'Unassigned'
    }

    return value?.replace('_', ' ') ?? '—'
  }

  return (
    <section className="panel activity-panel" aria-labelledby="activity-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Recent changes</p>
          <h2 id="activity-heading">Activity</h2>
        </div>
        <span className="count-badge">{activities.length}</span>
      </div>

      {activities.length === 0 ? (
        <p className="empty-state">No changes yet.</p>
      ) : (
        <ol className="activity-list">
          {activities.map((activity) => (
            <li key={activity.id}>
              <div>
                <strong>{activity.actor}</strong> changed{' '}
                <span>{fieldLabels[activity.field]}</span> on{' '}
                <strong>{activity.taskTitle}</strong>
              </div>
              <p>
                {formatValue(activity, activity.previousValue)}
                <span aria-hidden="true"> → </span>
                <span className="sr-only"> to </span>
                {formatValue(activity, activity.nextValue)}
              </p>
              <time dateTime={activity.at}>
                {new Date(activity.at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
