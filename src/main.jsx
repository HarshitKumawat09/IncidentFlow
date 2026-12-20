import React, { useState, useEffect } from 'react'
import { demo, request } from './data.js'
import { overdue, slaLabel, stages, targets } from './workflow.js'
import Editor from './Editor.jsx'

export default function App({ initialItems }) {
  const [items, setItems] = useState(initialItems || [])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(!initialItems)
  const [edit, setEdit] = useState(null)
  const [query, setQuery] = useState('')
  const [priority, setPriority] = useState('')
  const [status, setStatus] = useState('')
  const [group, setGroup] = useState('All incidents')
  const [now, setNow] = useState(Date.now())
  const [notice, setNotice] = useState('')

  async function refresh() {
    setLoading(true)
    try {
      setItems(await request())
      setError('')
      setNow(Date.now())
    } catch {
      setError('Could not load incidents. Check the server and refresh.')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    refresh()
    const timer = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(''), 3000)
      return () => clearTimeout(timer)
    }
  }, [notice])
  function reset(name = 'All incidents') {
    setGroup(name)
    setQuery('')
    setPriority('')
    setStatus('')
  }
  function done(result) {
    const rest = items.filter((x) => x._id !== edit._id)
    setItems(
      result
        ? [result, ...rest].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          )
        : rest,
    )
    setNotice(result ? 'Incident saved' : 'Incident deleted')
    setEdit(null)
    reset()
    setNow(Date.now())
  }
  const groups = {
    'All incidents': items,
    Active: items.filter((x) => !x.resolvedAt),
    Overdue: items.filter((x) => overdue(x, now)),
    Resolved: items.filter((x) => x.resolvedAt),
  }
  const visible = groups[group].filter(
    (x) =>
      (!priority || x.priority === priority) &&
      (!status || x.status === status) &&
      [x.title, x.service, x.owner, x._id]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )

  return (
    <>
      <nav>
        <div>
          <b>
            <svg width="34" height="34" viewBox="0 0 34 34">
              <rect width="34" height="34" rx="10" fill="#4569ff" />
              <path
                d="M5 18h6l4-10 5 18 3-8h6"
                fill="none"
                stroke="white"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            </svg>
            IncidentFlow
          </b>
          {demo ? (
            <span>Demo · resets on reload</span>
          ) : (
            <a href="?demo">Try sample data ↗</a>
          )}
        </div>
      </nav>
      <main>
        <header>
          <div>
            <small>OPERATIONS</small>
            <h1>Incident overview</h1>
          </div>
          <button
            className="primary"
            disabled={loading || !!error}
            onClick={() => setEdit({ status: 'Open', priority: 'Medium' })}
          >
            ＋ Report incident
          </button>
        </header>
        <div className="cards">
          {Object.entries(groups).map(([name, list], i) => (
            <button
              key={name}
              aria-pressed={group === name}
              onClick={() => reset(name)}
            >
              <span>{name}</span>
              <strong>{loading ? '–' : list.length}</strong>
              <i>{['≡', 'ϟ', '!', '✓'][i]}</i>
            </button>
          ))}
        </div>
        <section className="panel">
          <header>
            <h2>
              {group} <small>{visible.length}</small>
            </h2>
            <button onClick={refresh} disabled={loading}>
              ↻ Refresh
            </button>
          </header>
          <div className="filters">
            <input
              type="search"
              aria-label="Search incidents"
              placeholder="Search incidents, services or owners"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              aria-label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="">All priorities</option>
              {Object.keys(targets).map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
            <select
              aria-label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          {loading ? (
            <p>Loading incidents…</p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : !visible.length ? (
            <p>
              {items.length ? (
                <button onClick={() => reset()}>
                  No matches · Clear filters
                </button>
              ) : (
                'No incidents yet. Report an incident to get started.'
              )}
            </p>
          ) : (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      'Incident',
                      'Priority',
                      'Status',
                      'Assigned to',
                      'Resolution SLA',
                    ].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((x) => (
                    <tr key={x._id} onClick={() => setEdit(x)}>
                      <td>
                        <button>{x.title}</button>
                        <small>
                          #{x._id.slice(-6)} · {x.service} ·{' '}
                          {new Date(x.createdAt).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </small>
                      </td>
                      <td>
                        <b className={x.priority}>● &nbsp;{x.priority}</b>
                      </td>
                      <td>
                        <span className={x.status}>{x.status}</span>
                      </td>
                      <td>{x.owner || 'Unassigned'}</td>
                      <td className={overdue(x, now) ? 'danger' : ''}>
                        {slaLabel(x, now)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <p className="legend">
          Resolution targets from reporting time · Critical 1h · High 4h ·
          Medium 12h · Low 24h
        </p>
      </main>
      {edit && (
        <Editor
          reload={() => {
            setEdit(null)
            refresh()
          }}
          item={edit}
          close={() => setEdit(null)}
          done={done}
        />
      )}
      {notice && <aside role="status">{notice}</aside>}
    </>
  )
}
