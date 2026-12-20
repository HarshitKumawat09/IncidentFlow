import { change } from './incident.js'
import { stages } from './workflow.js'

export const demo =
  globalThis.location?.protocol === 'file:' ||
  globalThis.location?.search === '?demo'
export function examples() {
  const rows = [
    [
      'Payment gateway timeout',
      'Checkout API',
      'Critical',
      'Aarav Shah',
      18,
      1,
      'Customers see a timeout when confirming card payments.',
    ],
    [
      'Elevated latency on product search',
      'Search',
      'High',
      'Meera Rao',
      52,
      2,
      'Search requests take over two seconds at peak load.',
    ],
    [
      'Webhook delivery failures',
      'Integrations',
      'High',
      '',
      275,
      0,
      'Partner notifications are backing up in the retry queue.',
    ],
    [
      'Delayed password reset emails',
      'Identity',
      'Medium',
      'Dev Patel',
      316,
      1,
      'Reset links arrive more than ten minutes after submission.',
    ],
    [
      'Missing dashboard metrics',
      'Analytics',
      'Low',
      'Meera Rao',
      422,
      0,
      'The daily traffic panel does not show recent events.',
    ],
    [
      'File uploads returning 503',
      'Storage',
      'Critical',
      'Dev Patel',
      700,
      3,
      'New attachments fail for users on the mobile client.',
    ],
    [
      'Stale account balances',
      'Billing',
      'Medium',
      'Aarav Shah',
      1500,
      3,
      'Recent transactions are missing from account totals.',
    ],
  ]
  return rows.map(
    ([title, service, priority, owner, age, step, description], i) => {
      const at = (n) =>
        new Date(Date.now() - (age - n * 5) * 60000).toISOString()
      let item = change(
        { title, service, priority, owner, description, status: 'Open' },
        null,
        at(0),
      )
      for (let n = 1; n <= step; n++) {
        item = change(
          {
            ...item,
            status: stages[n],
            note: [
              '',
              'Reviewing request logs.',
              'Rolled back the latest release.',
              'Verified recovery in production.',
            ][n],
          },
          item,
          at(n),
        )
      }
      return { ...item, _id: String(1058 - i) }
    },
  )
}
let sample = demo ? examples() : []
let sequence = 1059
export async function request(method = 'GET', item) {
  if (demo) {
    if (method === 'GET') return sample
    const before = sample.find((x) => x._id === item._id)
    const rest = sample.filter((x) => x !== before)
    if (method === 'DELETE') {
      sample = rest
      return
    }
    const result = {
      ...change(item, before),
      _id: before?._id || String(sequence++),
    }
    sample = [result, ...rest]
    return result
  }
  let path = '/api/incidents' + (item?._id ? '/' + item._id : '')
  if (method === 'DELETE') path += '?version=' + item.version
  const response = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: ['POST', 'PUT'].includes(method) ? JSON.stringify(item) : undefined,
  })
  if (response.status === 204) return
  const data = await response.json()
  if (!response.ok) {
    const error = new Error(data.error || 'Request failed.')
    error.status = response.status
    throw error
  }
  return data
}
