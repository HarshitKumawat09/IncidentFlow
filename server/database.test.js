import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MongoClient } from 'mongodb'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createApp } from './app.js'

test('HTTP round trip with a disposable MongoDB collection', async (t) => {
  const db = new MongoClient(
    process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/incidentflow',
    { serverSelectionTimeoutMS: 5000 },
  )
  t.after(() => db.close())
  await db.connect()
  const collection = db.db().collection('test_' + randomUUID())
  const server = createApp(collection).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port + '/api/incidents'
  const options = (method, item) => ({
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item),
  })
  try {
    const result = await fetch(
      url,
      options('POST', {
        title: 'Test outage',
        service: 'Auth',
        description: 'Login unavailable',
        priority: 'Critical',
        status: 'Open',
      }),
    )
    assert.equal(result.status, 201)
    const item = await result.json()
    const path = url + '/' + item._id
    const edit = options('PUT', { ...item, status: 'Investigating' })
    const responses = await Promise.all([fetch(path, edit), fetch(path, edit)])
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409])
    const [saved] = await (await fetch(url)).json()
    assert.equal(saved.history.length, 2)
    assert.equal(
      (await fetch(path + '?version=2', { method: 'DELETE' })).status,
      204,
    )
    assert.equal(await collection.countDocuments(), 0)
  } finally {
    server.close()
    await collection.drop()
  }
})
