import React, { useEffect, useRef, useState } from 'react'
import { stages, targets } from './workflow.js'
import { request } from './data.js'

export default function Editor({ item, close, done, reload }) {
  const dialog = useRef()
  const [status, setStatus] = useState(item.status)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const existing = !!item._id
  const locked = item.status === 'Resolved'
  const index = stages.indexOf(item.status)
  useEffect(() => {
    dialog.current.showModal()
  }, [])

  async function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    await save(existing ? 'PUT' : 'POST', {
      ...values,
      _id: item._id,
      version: item.version,
    })
  }

  async function save(method, values) {
    setBusy(true)
    try {
      const result = await request(method, values)
      done(result)
    } catch (e) {
      setError(e)
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <header>
        <h2>
          {existing ? 'Incident #' + item._id.slice(-6) : 'Report incident'}
        </h2>
        <button aria-label="Close" disabled={busy} onClick={close}>
          ×
        </button>
      </header>
      <form onSubmit={submit}>
        <fieldset disabled={busy || locked}>
          <label>
            Incident title
            <input
              name="title"
              defaultValue={item.title}
              required
              minLength={5}
              maxLength={100}
            />
          </label>
          <div className="pair">
            <label>
              Service
              <input
                name="service"
                defaultValue={item.service}
                required
                minLength={2}
                maxLength={50}
              />
            </label>
            <label>
              Assigned to
              <input
                name="owner"
                defaultValue={item.owner}
                maxLength={50}
                placeholder="Unassigned"
              />
            </label>
            <label>
              Priority
              <select name="priority" defaultValue={item.priority}>
                {Object.keys(targets).map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {stages.slice(index, index + (existing ? 2 : 1)).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Impact
            <textarea
              name="description"
              defaultValue={item.description}
              required
              minLength={10}
              maxLength={1500}
            />
          </label>
          {!locked && (
            <label>
              {status === 'Resolved'
                ? 'Resolution note (required)'
                : 'Update (optional)'}
              <textarea
                name="note"
                required={status === 'Resolved'}
                maxLength={500}
              />
            </label>
          )}
        </fieldset>
        {error && <p role="alert">{error.message}</p>}
        {error?.status === 409 && (
          <button
            type="button"
            onClick={() => {
              if (confirm('Discard this draft and reload the incident list?'))
                reload()
            }}
          >
            Reload latest incidents
          </button>
        )}
        <footer>
          {existing && (
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() =>
                confirm('Delete this incident and its history permanently?') &&
                save('DELETE', item)
              }
            >
              Delete
            </button>
          )}
          {!locked && (
            <button className="primary" disabled={busy}>
              {busy ? 'Saving…' : existing ? 'Save changes' : 'Create incident'}
            </button>
          )}
        </footer>
      </form>
      {existing && (
        <section>
          <h3>Activity history</h3>
          {item.history.map((entry, i) => (
            <article key={i}>
              <small>{new Date(entry.at).toLocaleString()}</small>
              <strong>{entry.summary}</strong>
              {entry.note}
            </article>
          ))}
        </section>
      )}
    </dialog>
  )
}
