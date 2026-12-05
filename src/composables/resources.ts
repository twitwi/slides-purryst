import { ref, type Ref } from 'vue'

// Runtime include/resource cache. Holds text (rendered HTML) and binary (data:
// URL) blobs keyed by source path, so `<sp-include>` and `<sp-img>`/`<sp-svg>`
// resolve without a network fetch in all modes (dev, export, file://). Entries
// are seeded at boot from canonical `<script type="text/html"
// data-sp-resource data-sp-resource-kind>` carriers and from `#add-resource()`
// in typst decks; the standalone export re-emits the live cache the same way.

const textResources = new Map<string, Ref<string | undefined>>()
const binaryResources = new Map<string, Ref<string | undefined>>()
const pendingText = new Map<string, Promise<void>>()
const pendingBinary = new Map<string, Promise<void>>()
let ignorePatterns: RegExp[] = []

export function setResourceIgnore(patterns: string[]): void {
  ignorePatterns = patterns.map(p => new RegExp(p))
}

function shouldIgnore(src: string): boolean {
  return ignorePatterns.some(re => re.test(src))
}

interface ResourceMeta {
  size: number
  timestamp: number
}
const meta = new Map<string, ResourceMeta>()

function setMeta(src: string, text?: string): void {
  meta.set(src, { size: text ? text.length : 0, timestamp: Date.now() })
}

export function getResource(src: string): Ref<string | undefined> {
  let r = textResources.get(src)
  if (!r) {
    r = ref(undefined)
    textResources.set(src, r)
  }
  return r
}

export function getBinaryResource(src: string): Ref<string | undefined> {
  let r = binaryResources.get(src)
  if (!r) {
    r = ref(undefined)
    binaryResources.set(src, r)
  }
  return r
}

export function preloadResource(src: string): Promise<void> {
  if (shouldIgnore(src)) return Promise.resolve()
  const r = getResource(src)
  if (r.value !== undefined) return Promise.resolve()
  if (pendingText.has(src)) return pendingText.get(src)!

  const promise = fetch(src)
    .then(r2 => {
      if (!r2.ok) throw new Error(`HTTP ${r2.status}`)
      return r2.text()
    })
    .then(text => {
      r.value = text
      setMeta(src, text)
      pendingText.delete(src)
    })
    .catch(() => {
      r.value = ''
      setMeta(src)
      pendingText.delete(src)
    })

  pendingText.set(src, promise)
  return promise
}

export function preloadBinaryResource(src: string): Promise<void> {
  if (shouldIgnore(src)) return Promise.resolve()
  const r = getBinaryResource(src)
  if (r.value !== undefined) return Promise.resolve()
  if (pendingBinary.has(src)) return pendingBinary.get(src)!

  const promise = fetch(src)
    .then(r2 => {
      if (!r2.ok) throw new Error(`HTTP ${r2.status}`)
      return r2.blob()
    })
    .then(blob => new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    }))
    .then(dataUrl => {
      r.value = dataUrl
      setMeta(src, dataUrl)
      pendingBinary.delete(src)
    })
    .catch(() => {
      r.value = ''
      setMeta(src)
      pendingBinary.delete(src)
    })

  pendingBinary.set(src, promise)
  return promise
}

export interface SerializableResourceEntry {
  key: string
  kind: 'text' | 'binary'
  value: string
}

// Serialize the live resource cache as ordered per-entry records, so the
// standalone export can re-emit each entry as its own canonical
// `<script type="text/html" data-sp-resource data-sp-resource-kind>` carrier
// (one format, no whole-blob JSON escaping).
export function serializeResourceEntries(): SerializableResourceEntry[] {
  const entries: SerializableResourceEntry[] = []
  for (const [k, r] of textResources) {
    if (r.value !== undefined) entries.push({ key: k, kind: 'text', value: r.value })
  }
  for (const [k, r] of binaryResources) {
    if (r.value !== undefined) entries.push({ key: k, kind: 'binary', value: r.value })
  }
  return entries
}

export interface ResourceEntry {
  path: string
  size: number
  timestamp: number
  type: 'text' | 'binary'
}

export function getResourceEntries(): ResourceEntry[] {
  const entries: ResourceEntry[] = []
  for (const [k] of textResources) {
    const m = meta.get(k)
    entries.push({ path: k, size: m?.size ?? 0, timestamp: m?.timestamp ?? 0, type: 'text' })
  }
  for (const [k] of binaryResources) {
    const m = meta.get(k)
    entries.push({ path: k, size: m?.size ?? 0, timestamp: m?.timestamp ?? 0, type: 'binary' })
  }
  return entries.sort((a, b) => b.timestamp - a.timestamp)
}

export function invalidateTextResources(): void {
  for (const r of textResources.values()) r.value = undefined
  for (const [k] of textResources) meta.delete(k)
  pendingText.clear()
}

export function invalidateResourceByFilename(filename: string): void {
  const base = window.location.href
  const changedUrl = new URL(filename, base).href
  for (const [key, ref] of textResources) {
    try {
      if (new URL(key, base).href === changedUrl) {
        ref.value = undefined
        meta.delete(key)
        pendingText.delete(key)
        return
      }
    } catch { /* skip unparseable keys */ }
  }
}

export function clearResources(): void {
  for (const r of textResources.values()) r.value = undefined
  for (const r of binaryResources.values()) r.value = undefined
  textResources.clear()
  binaryResources.clear()
  meta.clear()
  pendingText.clear()
  pendingBinary.clear()
}

export function removeResource(path: string): void {
  const r = textResources.get(path)
  if (r) r.value = undefined
  const b = binaryResources.get(path)
  if (b) b.value = undefined
  meta.delete(path)
}
