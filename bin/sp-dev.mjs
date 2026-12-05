#!/usr/bin/env node

import { createServer, loadConfigFromFile, mergeConfig } from 'vite'
import { resolve, dirname, basename } from 'path'
import { fileURLToPath } from 'url'
import { startTypstDev, wrapPage, extractBody } from '../lib/typst-dev.mjs'
import { parse, renderHelp, renderVersion } from '../lib/cli-args.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgDir = resolve(__dirname, '..')

const prog = basename(process.argv[1] ?? 'sp-dev')

// Subset of the flags the static `cli.mjs` serves: sp-dev only needs the server
// knobs plus help/version. Kept as its own table so help stays accurate here.
const devSpec = [
  { name: '--help', alias: '-h', kind: 'boolean', dest: 'help', help: 'Show this help and exit' },
  { name: '--version', alias: '-v', kind: 'boolean', dest: 'version', help: 'Show the version and exit' },
  { name: '--port', alias: '-p', kind: 'string', dest: 'port', default: 9999, help: 'Server port', validate: (v) => /^\d+$/.test(String(v)) },
  { name: '--host', kind: 'string', dest: 'host', default: '127.0.0.1', help: 'Address to bind' },
  { name: '--watch', alias: '-w', kind: 'string', dest: 'watch', help: 'Directory to watch for changes' },
  { name: '--root', alias: '-r', kind: 'string', dest: 'root', help: 'Project root directory' },
  { name: '--open', kind: 'boolean', dest: 'open', default: true, help: 'Open the browser on startup' },
  { name: '--no-open', kind: 'boolean', dest: 'noOpen', help: 'Do not open the browser' },
]

let options
let fileArgs
try {
  const parsed = parse(process.argv.slice(2), devSpec)
  options = parsed.options
  fileArgs = parsed.positionals
} catch (e) {
  console.error(`Error: ${e.message}`)
  console.error(`Try '${prog} --help' for usage.`)
  process.exit(1)
}

if (options.help) {
  console.log(renderHelp(devSpec, {
    prog,
    description: 'Vite-based dev server with live typst compilation (files may be .typ or .html).',
  }))
  process.exit(0)
}
if (options.version) {
  console.log(renderVersion(prog))
  process.exit(0)
}

const o = options
let watchDir = o.watch ?? '.'
let rootDir = o.root ?? '.'
let host = o.host
let port = Number(o.port)
let autoOpen = o.noOpen ? false : (o.open ?? true)

// --- Typst compilation (shared pipeline) ---
// Each .typ entry point gets its own isolated startTypstDev pipeline.
const typFiles = fileArgs.filter(f => f.endsWith('.typ'))
const typstStops = []
if (typFiles.length) {
  const serverRoot = resolve(process.cwd(), rootDir)
  const slidesPurrystPath = serverRoot === pkgDir ? '../src/index.ts' : 'slides-purryst'

  for (const f of typFiles) {
    const wrapOpts = { title: 'SlidesPurryst', author: '', jsPath: slidesPurrystPath, useModule: true, designWidth: 1920, designHeight: 1080, filepath: f }
    const { stop } = startTypstDev({
      pkgDir,
      rootDir: serverRoot,
      fileArg: f,
      errorKey: f,
      jsPath: slidesPurrystPath,
      useModule: true,
      wrapOutput: (raw) => wrapPage(extractBody(raw), wrapOpts),
    })
    typstStops.push(stop)
  }
}

// --- Vite server ---
process.env.SP_WATCH_DIR = resolve(process.cwd(), watchDir)
process.env.SP_ROOT_DIR = resolve(process.cwd(), rootDir)

const serverRoot = resolve(process.cwd(), rootDir)

const { config: spConfig } = await loadConfigFromFile(
  { command: 'serve', mode: 'development' },
  resolve(pkgDir, 'vite.config.ts'),
)

const overrides = {
  root: serverRoot,
  configFile: false,
  server: {
    port,
    host,
  },
}

const finalConfig = mergeConfig(spConfig, overrides)
console.log(`  Starting server`)
const server = await createServer(finalConfig)
await server.listen()

console.log(`\n  SlidesPurryst dev server running at http://${host}:${port}`)
console.log(`  Serving ${serverRoot}`)
// Defer the URL banner a moment so the first typst build's own output (watch
// emits "compiling..."/"compiled successfully") lands first and the URLs stay
// visible at the bottom without scrolling.
setTimeout(() => {
  const urls = fileArgs.map(f => `http://${host}:${port}/${f.replace(/\.typ$/, '.html')}`)
  const openUrl = urls[0] || `http://${host}:${port}/`
  urls.forEach(u => console.log(`  🚀 URL: ${u}`))
  if (autoOpen) {
      const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open'
      import('child_process').then(({ spawn }) => {
        try { spawn(cmd, [openUrl], { stdio: 'ignore' }) } catch {}
      })
  }
  console.log()
}, 1000)

// --- Cleanup ---
const cleanup = () => {
  typstStops.forEach(stop => stop())
  process.exit()
}
process.on('SIGINT', cleanup)
process.on('SIGTERM', cleanup)
