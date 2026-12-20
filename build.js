import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const bundle = await build({
  entryPoints: ['src/browser.jsx'],
  bundle: true,
  write: false,
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
})
const style = await readFile('src/style.css', 'utf8')
const html =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>IncidentFlow</title><style>' +
  style +
  '</style></head><body><div id="root"></div><script>' +
  bundle.outputFiles[0].text.replaceAll('</script', '<\\/script') +
  '</script></body></html>'
await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', html)

if (process.argv.includes('--demo')) {
  await mkdir('docs', { recursive: true })
  await writeFile('docs/demo.html', html)
}
