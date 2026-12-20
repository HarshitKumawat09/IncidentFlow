import { MongoClient } from 'mongodb'
import { once } from 'node:events'
import { createApp } from './app.js'

let client
let server
let stage = 'configuration'

async function shutdown() {
  if (server?.listening) {
    const timeout = setTimeout(() => server.closeAllConnections(), 5000)
    await new Promise((resolve) => server.close(resolve))
    clearTimeout(timeout)
  }
  await client?.close()
}

async function fail(error) {
  // Connection strings can contain credentials. Only log diagnostic codes.
  console.error('Failure during', stage, error.name, error.code || '')
  process.exitCode = 1
  await shutdown()
}

try {
  const port = Number(process.env.PORT || 4173)
  client = new MongoClient(
    process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/incidentflow',
    {
      serverSelectionTimeoutMS: 5000,
    },
  )
  stage = 'MongoDB connection'
  await client.connect()
  const incidents = client.db().collection('incidents')
  stage = 'index creation'
  await incidents.createIndex({ createdAt: -1 })
  stage = 'HTTP listen on port ' + port
  server = createApp(incidents).listen(port, '127.0.0.1')
  await once(server, 'listening')
  stage = 'HTTP service'
  server.on('error', fail)
  console.log('IncidentFlow at http://127.0.0.1:' + port)
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, shutdown)
} catch (error) {
  await fail(error)
}
