#!/usr/bin/env node

import http from 'http'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { fileURLToPath } from 'url'
import { handleEdit } from '../lib/edit-handler.mjs'
import { startTypstDev, ensureTypstLink, libLinkMessage, wrapPage, extractBody } from '../lib/typst-dev.mjs'
import { sseRegisterClient, sseBroadcast, getTypstErrors } from '../lib/sse.mjs'
import { pickItems } from '../lib/copy-menu.mjs'
import { parse, renderHelp, renderVersion } from '../lib/cli-args.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkgDir = path.resolve(__dirname, '..')
const distDir = path.resolve(pkgDir, 'dist')

const prog = path.basename(process.argv[1] ?? 'sp')

// The one source of truth for the flags this binary accepts: `parse` maps argv
// onto options and `renderHelp` renders the --help text from this same table.
const cliSpec = [
  { name: '--help', alias: '-h', kind: 'boolean', dest: 'help', help: 'Show this help and exit' },
  { name: '--version', alias: '-v', kind: 'boolean', dest: 'version', help: 'Show the version and exit' },
  { name: '--port', alias: '-p', kind: 'string', dest: 'port', default: 9999, help: 'Server port', validate: (v) => /^\d+$/.test(String(v)) },
  { name: '--host', kind: 'string', dest: 'host', default: '127.0.0.1', help: 'Address to bind' },
  { name: '--watch', alias: '-w', kind: 'string', dest: 'watch', help: 'Directory to watch for changes' },
  { name: '--root', alias: '-r', kind: 'string', dest: 'root', help: 'Project root directory' },
  { name: '--compile', kind: 'boolean', dest: 'compile', help: 'Compile each .typ once, then exit' },
  { name: '--copy', kind: 'optional-string', dest: 'copy', help: 'Interactive copy selector, or --copy=#group,#group non-interactively' },
  { name: '--copy-bundle', kind: 'boolean', dest: 'copyBundle', help: 'Copy the frozen framework bundle' },
  { name: '--copy-agents', kind: 'boolean', dest: 'copyAgents', help: 'Copy AGENTS + AUTHORING docs' },
  { name: '--copy-fonts', kind: 'boolean', dest: 'copyFonts', help: 'Copy the default font' },
  { name: '--force', kind: 'boolean', dest: 'force', help: 'Overwrite existing files' },
  { name: '--link-typst', kind: 'boolean', dest: 'linkTypst', help: 'Link the typst library into the project' },
  { name: '--open', kind: 'boolean', dest: 'open', default: true, help: 'Open the browser on startup' },
  { name: '--no-open', kind: 'boolean', dest: 'noOpen', help: 'Do not open the browser' },
]

let options
let specifiedFiles
try {
  const parsed = parse(process.argv.slice(2), cliSpec)
  options = parsed.options
  specifiedFiles = parsed.positionals
} catch (e) {
  console.error(`Error: ${e.message}`)
  console.error(`Try '${prog} --help' for usage.`)
  process.exit(1)
}

if (options.help) {
  console.log(renderHelp(cliSpec, {
    prog,
    description: 'Serve a presentation, or --compile a .typ once (files may be .typ or .html).',
  }))
  process.exit(0)
}
if (options.version) {
  console.log(renderVersion(prog))
  process.exit(0)
}

const o = options
let root = path.resolve(process.cwd(), o.root ?? '.')
let watchDir = o.watch ? path.resolve(process.cwd(), o.watch) : null
let host = o.host
let port = Number(o.port)
let toCopy = []
let linkTypst = o.linkTypst ?? false
let forceCopy = o.force ?? false
let promptCopy = false
let autoOpen = o.noOpen ? false : (o.open ?? true)
let compileOnly = o.compile ?? false

if (o.copyBundle) toCopy.push('#bundle')
if (o.copyAgents) toCopy.push('#agents')
if (o.copyFonts) toCopy.push('#fonts')
if (o.copy === true) {
  // Bare --copy: interactive selector (see promptCopy below).
  promptCopy = true
} else if (typeof o.copy === 'string' && o.copy) {
  // Non-interactive form of --copy: --copy=#fonts,#bundle (the # is optional).
  // This is how future groups become usable without minting a new flag.
  for (const spec of o.copy.split(/[\s,]+/).filter(Boolean)) {
    toCopy.push(spec.startsWith('#') ? spec : `#${spec}`)
  }
}

const bundleFile = path.join(distDir, 'slides-purryst.bundle.js')
// Cache-bust the bundle reference with a content hash so a rebuilt bundle is
// always re-fetched by the browser (avoids stale JS after a server restart).
const bundleHash = (() => {
  try {
    return crypto.createHash('md5').update(fs.readFileSync(bundleFile)).digest('hex').slice(0, 8)
  } catch { return Date.now().toString(16) }
})()
const agentsFile = path.join(pkgDir, 'AGENTS.md')
const authoringFile = path.join(pkgDir, 'assets', 'AUTHORING.md')

let oneShot = false

const assets = 'assets'
// Named groups of files that can be copied into a project. An entry is either
// 'name' (taken from the package's assets/ and mirrored to <root>/assets/) or
// [src, dest] when the two differ; see assetPaths(). `desc` is what --copy
// shows in its selector, so adding a group here makes it selectable too.
const bundles = {
  '#start': {
    desc: 'starter .typ file for a new typst based presentation',
    files: [['index.typ', '/index.typ']],
  },
  '#ignore': {
    desc: 'starter .gitignore for a new project',
    files: [['gitignore', '/.gitignore']],
  },
  '#agents': {
    desc: 'offline documentation for AI agents',
    files: [[agentsFile, '/AGENTS.md'], [authoringFile, 'AUTHORING.md']],
  },
  '#bundle': {
    desc: 'framework bundle · freezes this version for the project',
    files: [[bundleFile, '/slides-purryst.bundle.js']],
  },
  '#font:nunito': {
    desc: 'default font (Nunito) and its @font-face css',
    files: ['nunito.css', 'nunito-latin-wght-italic.woff2', 'nunito-latin-wght-normal.woff2'],
  },
  '#csl': {
    desc: 'Compact bibliography format (Citation Style Language, CSL)',
    files: ['compact.csl'],
    unchecked: true,
  },
  '#start:html': {
    desc: 'starter .html file for a new pure-html presentation',
    files: [['index.html', '/index.html']],
    unchecked: true,
  },
}

// Resolves one copy entry to source and destination paths. Sources are relative
// to the package, destinations to --root, both under assets/ by default. A
// leading '/' on dest means "from the project root" instead, and an absolute
// src is used as-is: that is how the built bundle (dist/) and the package-root
// AGENTS.md join groups that are otherwise about assets/.
function assetPaths(src, dest = src) {
  const fromRoot = dest.startsWith('/')
  if (fromRoot) dest = dest.slice(1)
  return {
    srcPath: path.isAbsolute(src) ? src : path.join(pkgDir, assets, src),
    destPath: path.join(root, fromRoot ? '' : assets, dest),
  }
}

// Human-readable preview of a group, for the --copy selector. The markers come
// from the same resolution the installer uses, so the menu cannot drift from
// what actually gets written: "(exists)" means it will be Skipped without
// --force, "(source missing!)" means the copy would fail mid-batch (e.g. dist/
// before a build).
function groupPreview(files) {
  return files.map((entry) => {
    const [src, dest] = Array.isArray(entry) ? entry : [entry, entry]
    const { srcPath, destPath } = assetPaths(src, dest)
    const mark = !fs.existsSync(srcPath) ? ' (source missing!)' : fs.existsSync(destPath) ? ' (exists)' : ''
    return path.relative(root, destPath) + mark
  }).join(', ')
}

function installAsset(src, dest, { force = forceCopy, ignoreFailed = false } = {}) {
  const { srcPath, destPath } = assetPaths(src, dest)
  if (!force && fs.existsSync(destPath)) {
    console.log(`Skipped ${destPath} (already exists)`)
    return
  }
  // Ensure the destination directory exists
  try {
    fs.mkdirSync(path.dirname(destPath), { recursive: true })
  } catch (e) {
    console.error(`Failed to create directory for ${destPath}: ${e.message}`)
    if (!ignoreFailed) {
      process.exit(1)
    }
  }
  try {
    fs.copyFileSync(srcPath, destPath)
    console.log(`Copied ${srcPath} → ${destPath}`)
  } catch (e) {
    console.error(`Failed to copy ${srcPath} → ${destPath}: ${e.message}`)
    if (!ignoreFailed) {
      process.exit(1)
    }
  }
}

if (linkTypst) {
  const link = ensureTypstLink(pkgDir, root, { force: forceCopy })
  const msg = libLinkMessage(link)
  const text = msg ? msg.text
    : link.status === 'kept-local' ? `${link.linkPath} is a copy of the library, left as is`
    : `${link.linkPath} → ${link.to} (already linked)`
  // Anything we could not do, or that leaves the project unbuildable, is a failure
  // of this one-shot command rather than something to just mention. A link to
  // another existing copy is not: that project does compile, just on other sources.
  if (['error', 'missing-lib', 'broken-local'].includes(link.status)) {
    console.error(`\n${text}\n`)
    process.exit(1)
  }
  console.log(text)
  oneShot= true
}

function processSpec(spec) {
  if (typeof spec === 'string' && spec.startsWith('#')) {
    const bundleSpec = bundles[spec]
    if (!bundleSpec) {
      console.error(`Unknown copy specifier: ${spec} (known groups: ${Object.keys(bundles).join(', ')})`)
      process.exit(1)
    }
    processSpecList(bundleSpec.files)
    return
  }
  if (Array.isArray(spec)) {
    const [src, dest] = spec
    installAsset(src, dest)
  } else {
    installAsset(spec, spec)
  }
}
function processSpecList(specList) {
  for (const spec of specList) {
    processSpec(spec)
  }
}

if (promptCopy) {
  const keys = Object.keys(bundles)
  if (!process.stdin.isTTY) {
    console.error('--copy needs a terminal to ask what to copy.')
    console.error(`Groups: ${keys.join(' ')}`)
    console.error(`Select them as flags (${keys.map((k) => `--copy-${k.slice(1)}`).join(' ')}) or as --copy=${keys.map((k) => k.slice(1)).join(',')}`)
    process.exit(1)
  }
  // Any --copy-* flag narrows the pre-selection to what was asked for; a bare
  // --copy starts with everything checked, Enter being then "detach it all".
  const prechecked = new Set(toCopy)
  if (prechecked.size === 0) {
    // nothing explicitly requested, so start with the default groups checked (the ones that are not marked unchecked in the bundles table).
    for (const [key, bundle] of Object.entries(bundles)) {
      if (!bundle.unchecked) prechecked.add(key)
    }
  }
  const chosen = await pickItems(`What to copy into ${root}?`, keys.map((key) => ({
    id: key,
    label: key.slice(1),
    hint: bundles[key].desc,
    detail: groupPreview(bundles[key].files),
    checked: prechecked.has(key),
  })))
  if (!chosen) {
    console.log('Aborted, nothing copied.')
    process.exit(130)
  }
  // Replace rather than append: the pre-checked groups must not be copied twice.
  toCopy = chosen
  // Set unconditionally, so leaving everything unchecked exits rather than booting the server.
  oneShot = true
  if (toCopy.length === 0) console.log('\nNothing selected — nothing to copy.')
}

if (toCopy.length > 0) {
  processSpecList(toCopy)
  oneShot= true
}

if (oneShot) {
  process.exit(0)
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.cjs': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
}

const resolvedWatchDir = watchDir ? path.resolve(process.cwd(), watchDir) : root
let watchTimer = null
try {
  fs.watch(resolvedWatchDir, { recursive: true }, (event, filename) => {
    if (!filename || !filename.endsWith('.html')) return
    if (filename.split('/').some(seg => seg.startsWith(',,'))) return
    if (watchTimer) clearTimeout(watchTimer)
    watchTimer = setTimeout(() => sseBroadcast('update', filename), 100)
  })
} catch {}

function serveFile(res, filePath) {
  if (!filePath) { res.writeHead(404); res.end('Not found'); return }
  const ext = path.extname(filePath)
  const contentType = MIME[ext] || 'application/octet-stream'
  try {
    const data = fs.readFileSync(filePath)
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
}

function resolveFilePath(urlPath) {
  const decoded = decodeURIComponent(urlPath)
  const relative = decoded.replace(/^\//, '') || 'index.html'
  const userPath = path.resolve(root, relative)
  if (userPath.startsWith(root) && fs.existsSync(userPath)) return userPath
  const distPath = path.resolve(distDir, relative)
  if (distPath.startsWith(distDir) && fs.existsSync(distPath)) return distPath
  return null
}

// --- Typst compilation (shared pipeline) ---
// Each .typ entry point gets its own isolated startTypstDev pipeline.
const typFiles = specifiedFiles.filter(f => f.endsWith('.typ'))
const typstStops = []
// Warn (non-fatally) if a local slides-purryst.bundle.js is present but stale:
// the generated HTML loads that local copy, so a mismatch means the browser
// would run an old engine even though the packaged bundle was rebuilt. Printed
// after the URL banner (below) so it stays visible at the bottom.
let staleBundleWarning = null
if (typFiles.length) {
  const localBundle = path.join(root, 'slides-purryst.bundle.js')
  if (fs.existsSync(localBundle)) {
    try {
      const local = fs.readFileSync(localBundle)
      const packaged = fs.readFileSync(bundleFile)
      if (!local.equals(packaged)) {
        staleBundleWarning = `\n  ⚠ Local slides-purryst.bundle.js is out of date (differs from the bundled version).\n` +
          `    The generated HTML will load this stale copy. Re-copy it with:  slides-purryst --force --copy-bundle .`
      }
    } catch {}
  }
}

// --- One-shot compile (--compile): compile each .typ entry once and exit. ---
if (compileOnly) {
  if (staleBundleWarning) console.log(staleBundleWarning)
  let ok = true
  for (const f of typFiles) {
    const htmlRel = f.replace(/\.typ$/, '.html')
    const depth = htmlRel.split('/').length - 1
    const jsPath = (depth ? '../'.repeat(depth) : './') + 'slides-purryst.bundle.js?v=' + bundleHash
    try {
      const { initialOk } = startTypstDev({
        pkgDir,
        rootDir: root,
        fileArg: f,
        errorKey: f,
        jsPath,
        useModule: false,
        watch: false,
        wrapOutput: (raw) => wrapPage(extractBody(raw), { title: 'SlidesPurryst', author: '', jsPath, useModule: false, designWidth: 1920, designHeight: 1080, filepath: f }),
      })
      if (!initialOk) ok = false
    } catch (e) {
      console.error(`\n${e.message}\n`)
      ok = false
    }
  }
  process.exit(ok ? 0 : 1)
}

if (typFiles.length) {
  for (const f of typFiles) {
    const htmlRel = f.replace(/\.typ$/, '.html')
    const depth = htmlRel.split('/').length - 1
    const jsPath = (depth ? '../'.repeat(depth) : './') + 'slides-purryst.bundle.js?v=' + bundleHash
    try {
      const { stop } = startTypstDev({
        pkgDir,
        rootDir: root,
        fileArg: f,
        errorKey: f,
        jsPath,
        useModule: false,
        wrapOutput: (raw) => wrapPage(extractBody(raw), { title: 'SlidesPurryst', author: '', jsPath, useModule: false, designWidth: 1920, designHeight: 1080, filepath: f }),
      })
      typstStops.push(stop)
    } catch (e) {
      console.error(`\n${e.message}\n`)
      process.exit(1)
    }
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${host}:${port}`)
  const pathname = url.pathname

  if (pathname === '/__sp_events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    })
    res.write('event: connected\ndata: \n\n')
    sseRegisterClient(res)
    const errs = getTypstErrors()
    if (Object.keys(errs).length) res.write(`event: typst-error\ndata: ${JSON.stringify(errs)}\n\n`)
    return
  }

  if (pathname === '/__sp_edit') {
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', () => handleEdit(body, root, req.method, res))
    return
  }

  const filePath = resolveFilePath(pathname)
  serveFile(res, filePath)
})

server.listen(port, host, () => {
  const addr = `http://${host}:${port}`
  console.log(`\n  SlidesPurryst dev server running at ${addr}`)
  console.log(`  Serving ${root}${specifiedFiles.length ? '  (' + specifiedFiles.join(', ') + ')' : ''}\n`)
  // Defer the URL banner a moment so the first typst build's own output (watch
  // emits "compiling..."/"compiled successfully") lands first and the URLs stay
  // visible at the bottom without scrolling.
  setTimeout(() => {
    const urls = specifiedFiles.map(f => `${addr}/${f.replace(/\.typ$/, '.html')}`)
    const openUrl = urls[0] || addr
    urls.forEach(u => console.log(`  🚀 URL: ${u}`))
    if (staleBundleWarning) console.log(staleBundleWarning)
    if (autoOpen) {
      const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open'
      import('child_process').then(({ spawn }) => {
        try { spawn(cmd, [openUrl], { stdio: 'ignore' }) } catch {}
      })
    }
  }, 1000)
})

const cleanup = () => {
  typstStops.forEach(stop => stop())
  process.exit()
}
process.on('SIGINT', cleanup)
process.on('SIGTERM', cleanup)
