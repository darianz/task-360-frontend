export type Status = 'todo' | 'in_progress' | 'done'
export type Priority = 'low' | 'medium' | 'high'

export type Member = {
  id: string
  name: string
}

export type Task = {
  id: string
  title: string
  assigneeId: string | null
  status: Status
  priority: Priority
  createdAt: string
}

export type TaskPatch = Partial<
  Pick<Task, 'title' | 'assigneeId' | 'status' | 'priority'>
>

export type Activity = {
  id: string
  at: string
  actor: 'user' | 'system'
  taskId: string
  taskTitle: string
  field: 'title' | 'assigneeId' | 'status' | 'priority'
  previousValue: string | null
  nextValue: string | null
}

export type BoardSnapshot = {
  tasks: Task[]
  members: Member[]
  activities: Activity[]
}

export type BoardState = BoardSnapshot & {
  selectedTaskId: string | null
  status: 'loading' | 'live' | 'offline'
  writesInFlight: number
  selectTask: (taskId: string | null) => void
  applyServerSnapshot: (snapshot: BoardSnapshot) => void
  createTask: (title: string) => Promise<void>
  updateTask: (taskId: string, patch: TaskPatch) => Promise<void>
  deleteTask: (taskId: string) => Promise<void>
}
