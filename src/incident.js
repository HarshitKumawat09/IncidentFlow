import { validate } from './workflow.js'

export class RequestError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export function change(input, previous, now = new Date().toISOString()) {
  const errors = validate(input, previous)
  if (errors.length) throw new RequestError(errors.join(' '))
  if (previous && (!Number.isSafeInteger(input.version) || input.version < 1))
    throw new RequestError('A positive integer version is required.')
  if (previous && input.version !== previous.version)
    throw new RequestError(
      'Incident changed. Close and refresh before editing.',
      409,
    )

  const fields = [
    'title',
    'description',
    'owner',
    'service',
    'status',
    'priority',
  ]
  const values = Object.fromEntries(
    fields.map((key) => [key, (input[key] ?? '').trim()]),
  )
  const changes = previous
    ? fields
        .filter((k) => values[k] !== previous[k])
        .map((k) => {
          if (k === 'description' || k === 'title') return 'Edited ' + k
          return (
            k +
            ': ' +
            (previous[k] || 'Unassigned') +
            ' → ' +
            (values[k] || 'Unassigned')
          )
        })
    : ['Incident reported']
  const note = input.note?.trim() || ''
  if (!changes.length && !note)
    throw new RequestError('Change a field or add an update.')
  const entry = {
    at: now,
    summary: changes.join(' · ') || 'Update added',
    note,
  }
  return {
    ...values,
    createdAt: previous?.createdAt || now,
    resolvedAt: values.status === 'Resolved' ? now : null,
    version: (previous?.version || 0) + 1,
    history: [entry, ...(previous?.history || [])],
  }
}
