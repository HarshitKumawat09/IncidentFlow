import { mkdirSync } from 'node:fs'
import { spawn } from 'node:child_process'

const path = '.local/mongodb'
mkdirSync(path, { recursive: true })
const db = spawn('mongod', ['--dbpath', path, '--bind_ip', '127.0.0.1'], {
  stdio: 'inherit',
})
db.on('error', (error) => {
  console.error(
    'Unable to start mongod. Check MongoDB installation and PATH.',
    error.message,
  )
  process.exitCode = 1
})
db.on('exit', (code) => {
  process.exitCode = code ?? 1
})
