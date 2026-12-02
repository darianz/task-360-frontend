import { useEffect } from 'react'
import { getBoard } from './api'
import { ActivityLog } from './components/ActivityLog'
import { AssigneeView } from './components/AssigneeView'
import { CreateTaskForm } from './components/CreateTaskForm'
import { SummaryPanel } from './components/SummaryPanel'
import { TaskEditor } from './components/TaskEditor'
import { TaskList } from './components/TaskList'
import { useBoardStore } from './store'

export function App() {
  const status = useBoardStore((state) => state.status)
  const applyServerSnapshot = useBoardStore(
    (state) => state.applyServerSnapshot,
  )

  useEffect(() => {
    let active = true

    async function loadBoard() {
      try {
        const snapshot = await getBoard()

        if (!active) {
          return
        }

        applyServerSnapshot(snapshot)
        useBoardStore.setState({ status: 'live' })
      } catch {
        if (active) {
          useBoardStore.setState({ status: 'offline' })
        }
      }
    }

    void loadBoard()
    const interval = window.setInterval(() => void loadBoard(), 2_000)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [applyServerSnapshot])

  return (
    <main className="app-shell">
      <header className="page-header">
        <div>
          <p className="eyebrow">Shared workspace</p>
          <h1>Task board</h1>
          <p className="page-intro">
            One board, five views, and a single shared state.
          </p>
        </div>
        <span
          className={
            status === 'offline' ? 'live-badge offline-badge' : 'live-badge'
          }
        >
          {status}
        </span>
      </header>

      <CreateTaskForm />

      <div className="board-grid">
        <TaskList />
        <SummaryPanel />
        <TaskEditor />
        <AssigneeView />
        <ActivityLog />
      </div>
    </main>
  )
}
