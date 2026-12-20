export const stages = ['Open', 'Investigating', 'Monitoring', 'Resolved']
export const targets = { Critical: 1, High: 4, Medium: 12, Low: 24 }
export function deadline(item) {
  return Date.parse(item.createdAt) + targets[item.priority] * 3600000
}
export function overdue(item, now = Date.now()) {
  return !item.resolvedAt && deadline(item) <= now
}
export function duration(ms) {
  if (!Number.isFinite(ms)) return 'Unknown'
  if (ms < 0 && ms > -60000) return '<1m'
  const m = ms < 0 ? Math.floor(-ms / 60000) : Math.ceil(ms / 60000)
  return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + 'm'
}
export function validate(body, current) {
  const errors = []
  const fields = {
    title: [5, 100],
    service: [2, 50],
    owner: [0, 50],
    description: [10, 1500],
    note: [0, 500],
  }
  for (const [key, [min, max]] of Object.entries(fields)) {
    const value = body?.[key] ?? ''
    if (
      typeof value !== 'string' ||
      value.trim().length < min ||
      value.trim().length > max
    )
      errors.push(key + ' must contain ' + min + '–' + max + ' characters.')
  }
  if (
    typeof body?.priority !== 'string' ||
    !Object.hasOwn(targets, body.priority)
  )
    errors.push('Choose a valid priority.')
  const index = stages.indexOf(current?.status ?? 'Open')
  if (
    !body ||
    !(current ? stages.slice(index, index + 2) : ['Open']).includes(body.status)
  )
    errors.push('Follow the incident stages in order.')
  if (current?.status === 'Resolved')
    errors.push('Resolved incidents are read-only.')
  if (body?.status === 'Resolved' && !body.note?.trim?.())
    errors.push('Add a resolution note.')
  return errors
}

export function slaLabel(item, now) {
  const due = deadline(item)
  if (!Number.isFinite(due)) return 'Check priority'
  if (item.resolvedAt) {
    const end = Date.parse(item.resolvedAt)
    const elapsed = duration(Date.parse(item.createdAt) - end)
    return end > due ? elapsed + ' (late)' : elapsed + ' (on time)'
  }
  if (now === due) return 'Due now'
  return duration(due - now) + (now > due ? ' overdue' : ' left')
}
