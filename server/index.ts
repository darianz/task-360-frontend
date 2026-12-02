import express from 'express'
import {
  applyRandomUpdate,
  createTask,
  deleteTask,
  getBoard,
  updateTask,
} from './board.js'

const app = express()
const port = 3001

app.use(express.json())

app.get('/api/health', (_request, response) => {
  response.json({ ok: true })
})

app.get('/api/board', (_request, response) => {
  response.json(getBoard())
})

app.post('/api/tasks', (request, response) => {
  const result = createTask(request.body?.title)
  response.status(result.status).json(result.body)
})

app.patch('/api/tasks/:id', (request, response) => {
  const result = updateTask(request.params.id, request.body)
  response.status(result.status).json(result.body)
})

app.delete('/api/tasks/:id', (request, response) => {
  const result = deleteTask(request.params.id)
  response.status(result.status).json(result.body)
})

setInterval(() => {
  applyRandomUpdate()
}, 3_000)

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`)
})
