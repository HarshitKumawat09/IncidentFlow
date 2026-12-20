import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { examples } from '../src/data.js'
import { mkdtemp, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

test('React renders the incident list, overdue warning and empty state', async () => {
  const temp = await mkdtemp('./.render-')
  try {
    const outfile = temp + '/view.mjs'
    await build({
      entryPoints: ['src/main.jsx'],
      bundle: true,
      platform: 'node',
      packages: 'external',
      format: 'esm',
      outfile,
    })
    const { default: App } = await import(pathToFileURL(outfile))
    const render = (initialItems) =>
      renderToStaticMarkup(createElement(App, { initialItems }))
    const html = render(examples())
    assert.match(html, /Payment gateway timeout/)
    assert.match(html, /35m overdue/)
    assert.match(html, /15m \(on time\)/)
    assert.match(render([]), /No incidents yet/)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
})

test('resolved editor shows history with editing disabled', async () => {
  const temp = await mkdtemp('./.render-')
  try {
    const outfile = temp + '/editor.mjs'
    await build({
      entryPoints: ['src/Editor.jsx'],
      bundle: true,
      platform: 'node',
      packages: 'external',
      format: 'esm',
      outfile,
    })
    const { default: Editor } = await import(pathToFileURL(outfile))
    const item = examples().find((row) => row.resolvedAt)
    const html = renderToStaticMarkup(createElement(Editor, { item }))
    assert.match(html, /<fieldset disabled/)
    assert.match(html, /Activity history/)
    assert.doesNotMatch(html, /Save changes/)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
})
