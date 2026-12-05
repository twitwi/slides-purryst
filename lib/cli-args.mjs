// lib/cli-args.mjs
// Dependency-free, table-driven CLI argument parser, shared by the `sp` /
// `slides-purryst` / `sp-dev` binaries. All options are declared once in a spec
// table: the parser maps argv onto an options object, validates values, errors
// on unknown flags, and renders the --help / --version text from that same
// table — so help can never drift from what the parser actually accepts.
//
// A flag spec is a plain descriptor:
//
//   {
//     name:     '--port',           // canonical long form
//     alias:    '-p',               // optional short form
//     kind:     'boolean' | 'string' | 'optional-string',
//     dest:     'port',             // key on the returned options object
//                                   // (default: name without the leading '--')
//     default:  9999,               // applied when the flag is absent
//     validate: (v) => ... ,        // optional; return true when v is acceptable
//     help:     'Server port',      // one-line help text
//   }
//
// * 'boolean'          sets dest = true; passing a value (`--force=x`) is an
//                      error.
// * 'string'           consumes the next token, or the part after `--port=`; a
//                      missing value is an error.
// * 'optional-string'  like 'string', but a bare `--copy` (no value) is allowed
//                      and yields `true`, so the caller can tell `--copy` apart
//                      from `--copy=groups`.

import { readFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const pkgVersion = JSON.parse(
  readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8'),
).version

// Parse `argv` (e.g. process.argv.slice(2)) against `spec`. Throws on unknown
// options, missing/invalid values and boolean flags given a value. Returns
// `{ options, positionals }`: `options` maps each flag's dest to its value (with
// defaults applied for absent flags), `positionals` are the remaining token(s).
export function parse(argv, spec) {
  const byName = new Map()
  const byAlias = new Map()
  for (const s of spec) {
    const dest = s.dest ?? s.name.replace(/^--/, '')
    const entry = { ...s, dest }
    byName.set(s.name, entry)
    if (s.alias) byAlias.set(s.alias, entry)
  }

  const options = {}
  const positionals = []

  let i = 0
  let positionalOnly = false
  while (i < argv.length) {
    const token = argv[i]

    if (positionalOnly || !token.startsWith('-') || token === '-') {
      positionals.push(token)
      i++
      continue
    }
    if (token === '--') {
      positionalOnly = true
      i++
      continue
    }

    const eq = token.indexOf('=')
    const flag = eq === -1 ? token : token.slice(0, eq)
    const inline = eq === -1 ? undefined : token.slice(eq + 1)

    const s = byName.get(flag) ?? byAlias.get(flag)
    if (!s) throw new Error(`Unknown option: ${flag}`)

    if (s.kind === 'boolean') {
      if (inline !== undefined) throw new Error(`Option ${flag} does not take a value`)
      options[s.dest] = true
      i++
      continue
    }

    // string / optional-string
    let value = inline
    if (s.kind === 'string' && value === undefined) {
      const next = argv[i + 1]
      if (next === undefined || next === '--') {
        throw new Error(`Option ${flag} requires a value`)
      }
      value = next
      i += 2
    } else if (s.kind === 'optional-string' && value === undefined) {
      value = true
      i++
    } else {
      i++
    }

    if (s.validate && !s.validate(value)) {
      throw new Error(`Invalid value for ${flag}: ${JSON.stringify(value)}`)
    }
    options[s.dest] = value
  }

  // Apply defaults for flags that were never seen.
  for (const { dest, default: dflt } of byName.values()) {
    if (dflt !== undefined && !(dest in options)) options[dest] = dflt
  }

  return { options, positionals }
}

// Render a usage/help block from the spec table. `prog` is the invoked binary
// name (`sp`, `slides-purryst` or `sp-dev`), `description` a one-line purpose
// shown under the usage line. Default values are appended to each option's help
// text automatically.
export function renderHelp(spec, { prog = 'sp', description = '' } = {}) {
  const rows = spec.map((s) => {
    const flags = [s.alias, s.name].filter(Boolean).join(', ')
    const argPart = s.kind === 'string' ? ' <value>'
      : s.kind === 'optional-string' ? ' [=groups]' : ''
    let help = s.help
    if (s.default !== undefined) help += ` (default: ${s.default})`
    return { label: `  ${flags}${argPart}`, help }
  })
  const width = Math.max(2, ...rows.map((r) => r.label.length)) + 2
  const body = rows.map((r) => `  ${r.label.padEnd(width - 2)}  ${r.help}`).join('\n')
  return [
    `Usage: ${prog} [options] [file…]`,
    '',
    description,
    '',
    'Options:',
    body,
    '',
    `Run '${prog} --help' for this message.`,
  ].join('\n')
}

export function renderVersion(prog = 'sp') {
  return `${prog} ${pkgVersion}`
}
