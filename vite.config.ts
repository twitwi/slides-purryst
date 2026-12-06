import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'
import { resolve } from 'path'
import { watch, readFileSync, readdirSync } from 'fs'
import { handleEdit } from './lib/edit-handler.mjs'
import { sseRegisterClient, sseBroadcast, getTypstErrors } from './lib/sse.mjs'

// The dev server decides whether a live change is content-only (patch the live
// DOM in place) or structural (ask the client for a full reload). It compares
// the file it is about to broadcast with the version it last broadcast, so the
// baseline is always what the browser last loaded — it can never go stale the
// way a localStorage copy can across sessions/decks.
const CONTENT_SCRIPT_RE =
  /<script\b[^>]*\bclass\s*=\s*"[^"]*\bsp-content\b[^"]*"[^>]*>[\s\S]*?<\/script>/gi

function nonContentHash(html: string): number {
  const stripped = html.replace(new RegExp(CONTENT_SCRIPT_RE.source, 'gi'), '')
  let hash = 0
  for (const char of stripped) {
    hash = (hash << 5) - hash + char.charCodeAt(0)
    hash |= 0
  }
  return hash
}

function eachHtmlFile(dir: string, visit: (file: string) => void, depth = 0): void {
  if (depth > 8) return
  let entries
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const entry of entries) {
    const name = entry.name
    if (name.startsWith('.') || name.startsWith(',,') || name === 'node_modules' || name === 'dist') continue
    const file = resolve(dir, name)
    if (entry.isDirectory()) eachHtmlFile(file, visit, depth + 1)
    else if (entry.isFile() && name.endsWith('.html')) visit(file)
  }
}

export default defineConfig(({ mode }) => {
  const isProd = mode === 'production'
  const watchDir = process.env.SP_WATCH_DIR || resolve(__dirname, 'example')
  const rootDir = process.env.SP_ROOT_DIR || __dirname

  return {
    server: {
      watch: {
        ignored: ["**/demo-*.*", "**/index.html", "**/,,*", "**/slides-purryst"]
      }
    },
    plugins: [
      vue(),
      dts({ rollupTypes: true }),
      {
        name: 'sp-reload',
        configureServer(server) {

          server.middlewares.use('/__sp_events', (req, res) => {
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
          })

          server.middlewares.use('/__sp_edit', (req, res) => {
            let body = ''
            req.on('data', (chunk) => { body += chunk })
            req.on('end', () => handleEdit(body, rootDir, req.method as string, res))
          })

          // Serve custom component `.vue` files as raw source text. Without this,
          // Vite would transform an SFC import (and `?raw` is unavailable for a
          // plain fetch), and the runtime compiler needs the original source.
          // Path is resolved relative to the deck dir (watchDir), matching how
          // `#sp-components(("tag", "charts/MyChart.vue"))` is authored.
          server.middlewares.use('/__sp_components', (req, res) => {
            const file = String(req.url).replace(/^\/*/, '') // '/__sp_components/charts/..vue'
            let path = file
            const q = path.indexOf('?')
            if (q !== -1) path = path.slice(0, q)
            if (!path.endsWith('.vue')) { res.statusCode = 404; res.end('not a .vue'); return }
            const full = resolve(watchDir, path)
            let text: string | null = null
            try { text = readFileSync(full, 'utf-8') } catch {}
            if (text == null) { res.statusCode = 404; res.end('not found'); return }
            res.setHeader('Content-Type', 'text/plain; charset=utf-8')
            res.end(text)
          })

          // Inject SSE client into HTML responses
          server.middlewares.use((req, res, next) => {
            if (!req.url || !req.url.endsWith('.html')) { next(); return }
            const origEnd = res.end.bind(res)
            const origWrite = res.write.bind(res)
            const chunks: Buffer[] = []
            res.write = (chunk: any) => { chunks.push(Buffer.from(chunk)); return true }
            res.end = (chunk?: any) => {
              if (chunk) chunks.push(Buffer.from(chunk))
              let html = Buffer.concat(chunks).toString('utf-8')
              res.setHeader('Content-Length', Buffer.byteLength(html))
              origEnd(html)
            }
            next()
          })

          let timer: ReturnType<typeof setTimeout> | null = null
          // Baseline for the "did the non-content part change?" check. Seeded
          // from the files already on disk so the first live change after start
          // is classified correctly; files generated later are added lazily on
          // their first change (as a plain `update`, never a spurious reload).
          const lastNonContentHash = new Map<string, number>()
          eachHtmlFile(watchDir, (file) => {
            try { lastNonContentHash.set(file, nonContentHash(readFileSync(file, 'utf-8'))) } catch {}
          })
          //console.log("WATCHING "+htmlFile)
          watch(watchDir, { recursive: true }, (...o) => {
            //console.log("CHANGED ", ...o)
            // Only the *emitted* HTML (and other assets) should trigger a
            // refresh. The source `.typ` write is followed by a typst recompile
            // that rewrites the HTML a moment later; broadcasting on the `.typ`
            // itself would push an update while the HTML is still stale, making
            // the client re-fetch and re-render the deck for nothing (and again
            // once the real HTML lands).
            const changed = typeof o[1] === 'string' ? o[1] : ''
            if (changed.endsWith('.typ')) return
            if (timer) clearTimeout(timer)
            timer = setTimeout(() => {
              if (changed.endsWith('.html')) {
                const file = resolve(watchDir, changed)
                let html: string | null = null
                try { html = readFileSync(file, 'utf-8') } catch {}
                if (html != null) {
                  const hash = nonContentHash(html)
                  const previous = lastNonContentHash.get(file)
                  lastNonContentHash.set(file, hash)
                  // A structural change (head, config, wrapper, chunklet defs,
                  // …) cannot be patched into the live DOM, so ask for a full
                  // reload. Content-only changes keep the fast in-place path.
                  sseBroadcast(previous !== undefined && previous !== hash ? 'reload' : 'update', changed)
                  return
                }
              }
              // Custom component `.vue` sources are compiled at boot; the in-place
              // `update` path patches slide content only, so a `.vue` change must be
              // a full `reload` for `loadCustomComponents` to re-run on the new file.
              if (changed.endsWith('.vue')) { sseBroadcast('reload', changed); return }
              sseBroadcast('update', changed)
            }, 40)
          })
        }
      }
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
        'vue': 'vue/dist/vue.esm-browser.js'
      }
    },
    ...(isProd && {
      build: {
        lib: {
          entry: resolve(__dirname, 'src/index.ts'),
          name: 'SlidesPurryst',
          fileName: (format) =>
            `slides-purryst.${format}.${format === 'umd' ? 'cjs' : 'js'}`
        },
        rollupOptions: {
          external: ['vue', 'shiki'],
          output: {
            globals: { vue: 'Vue' },
            assetFileNames: (chunk) => {
              if (chunk.name === 'style.css') return 'slides-purryst.css'
              return 'slides-purryst.[ext]'
            }
          }
        }
      }
    })
  }
})