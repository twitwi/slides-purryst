// Descriptor-driven element editing ("draggable generalization").
//
// Any rendered element that carries a `data-sp-edit` (JSON: the control list
// with current values) and a `data-sp-edit-site` (JSON: the source anchor) can
// be selected in edit mode and adjusted through a properties panel. A control
// change is POSTed as a `set-prop` to `/__sp_edit`, which rewrites a single
// named argument of the exact `#fn(...)` call; the dev server's SSE "update"
// then remounts the deck with the refreshed source.
//
// This is the generalization of the earlier `rbox`-on-`sp-drag` mechanism: the
// geometry rect is just one control type, so any component can expose any of
// its named arguments as a control.

import { reactive, ref, watch } from 'vue'
import { spApi } from '../sp-api'
import {
  dragSaveBegin,
  dragSaveSettled,
  dragSaveFailed,
} from './dragEditing'

/** World-coordinate / source anchor for a `set-prop` write. */
export interface EditSite {
  file?: string
  line?: number
  offset?: number
  fn?: string
  ord?: number
}

export interface EditControl {
  key: string
  kind: 'range' | 'number' | 'select' | 'boolean' | 'string' | 'rect' | string
  value?: number | string | boolean
  min?: number
  max?: number
  step?: number
  label?: string
  placeholder?: string
  options?: Array<string | number>
  default?: number | string | boolean
}

/** Inferred placement/labeling info for the selected element. */
export interface EditSelection {
  element: HTMLElement | null
  controls: EditControl[]
  site: EditSite
}

/** The one element currently being edited via the panel, plus its controls. */
export const editSelection = reactive<EditSelection>({
  element: null,
  controls: [],
  site: {},
})

/** True while the properties editor is open (selection present). */
export const hasEditSelection = ref(false)

/** Selection guard: ignored while a geometry gesture is in flight. */
let gestureCount = 0
export function selectionGestureStart() { gestureCount++ }
export function selectionGestureEnd() {
  setTimeout(() => { gestureCount = Math.max(0, gestureCount - 1) }, 0)
}
function selectionLocked() { return gestureCount > 0 }

// Remember the selected site so a dev-server remount can rebind to the new DOM
// node carrying the same anchor.
let lastSiteJson: string | null = null

function parseJson<T>(raw: string | null | undefined): T | null {
  if (!raw) return null
  try { return JSON.parse(raw) as T } catch { return null }
}

function readControl(attr: string | null): EditControl | null {
  const raw = attrOr(attr)
  if (!raw) return null
  const c = parseJson<EditControl>(raw)
  if (c && typeof c === 'object' && typeof (c as any).kind === 'string') return c
  return null
}

function attrOr(v: string | null | undefined): string | null {
  return v && v.length > 0 ? v : null
}

/** Extract the site anchor from an editable element. */
export function siteOfElement(el: Element): EditSite {
  const raw = el.getAttribute('data-sp-edit-site')
  const site = parseJson<Record<string, unknown>>(raw) ?? {}
  const out: EditSite = {}
  if (typeof site.file === 'string') out.file = site.file
  if (typeof site.line === 'number') out.line = site.line
  if (typeof site.offset === 'number') out.offset = site.offset
  if (typeof site.fn === 'string') out.fn = site.fn
  if (typeof site.ord === 'number') out.ord = site.ord
  return out
}

/** Extract the control list from an editable element. */
export function controlsOfElement(el: Element): EditControl[] {
  const raw = el.getAttribute('data-sp-edit')
  const parsed = parseJson<{ controls?: unknown }>(raw)
  const list = parsed?.controls
  if (!Array.isArray(list)) return []
  return list
    .map((c) => (typeof c === 'object' && c !== null ? c : null))
    .filter((c): c is EditControl => !!c && typeof (c as any).key === 'string')
}

export function isEditableEl(el: Element): boolean {
  return !!el.getAttribute('data-sp-edit-site')
}

/** Does `el` (or an ancestor) carry an edit descriptor? Returns the element. */
export function editableTargetFrom(e: EventTarget | null): Element | null {
  if (!(e instanceof Element)) return null
  return e.closest('[data-sp-edit]')
}

/**
 * Select an element to edit via the panel. Reads its descriptor + site. When
 * `el` is null, clears the selection.
 */
export function selectEditElement(el: Element | null) {
  if (selectionLocked()) return
  if (el) {
    editSelection.element = el as HTMLElement
    editSelection.controls = controlsOfElement(el)
    editSelection.site = siteOfElement(el)
    lastSiteJson = (el.getAttribute('data-sp-edit-site') ?? '').trim() || null
    hasEditSelection.value = true
    syncSelectionClass()
  } else {
    clearEditSelection()
  }
}

export function clearEditSelection() {
  editSelection.element = null
  editSelection.controls = []
  editSelection.site = {}
  lastSiteJson = null
  hasEditSelection.value = false
  syncSelectionClass()
}

function syncSelectionClass() {
  document.body.classList.toggle('sp-edit-selected', hasEditSelection.value)
}

/**
 * Rebind the selection to the new node carrying the same site anchor after a
 * dev-server remount (the old element is gone). Returns true when rebound.
 */
export function rebindSelection(root: ParentNode): boolean {
  if (!hasEditSelection.value || !lastSiteJson) return false
  const current = editSelection.element
  if (current && current.isConnected && current.getAttribute('data-sp-edit-site') === lastSiteJson) {
    return true
  }
  let found: Element | null = null
  for (const el of root.querySelectorAll('[data-sp-edit-site]')) {
    if ((el.getAttribute('data-sp-edit-site') ?? '').trim() === lastSiteJson) {
      found = el
      break
    }
  }
  if (found) {
    editSelection.element = found as HTMLElement
    editSelection.controls = controlsOfElement(found)
    // Re-read the site in case fns/ords shifted.
    editSelection.site = siteOfElement(found)
    return true
  }
  return false
}

// The live-update channel (core.ts) calls this after a remount so the panel
// doesn't drop its target.
let rebindHook: ((root: ParentNode) => boolean) | null = null
export function setRebindHook(hook: (root: ParentNode) => boolean): void {
  rebindHook = hook
}

/** Standard edit-mode toggle target counter/toggle entry (see core wiring). */
export function setEditMode(on: boolean) {
  spApi.editMode = on
  if (!on) clearEditSelection()
}

/**
 * POST a single control value back to the `#fn(...)` call in the .typ source.
 * Auto-save: fires on control commit, reuses the shared save chip state.
 */
export async function commitControl(
  control: EditControl,
  value: number | string | boolean,
  site?: EditSite
): Promise<void> {
  const s = site ?? editSelection.site
  if (!s.file || !s.fn || s.ord == null) {
    dragSaveFailed()
    throw new Error(`No source anchor for property ${control.key}`)
  }
  dragSaveBegin()
  // Old-value guard: the server refuses a write if the arg changed since the
  // user started editing this control. The `old` sentinel is the panel's cached
  // `control.value`, which can go stale if the compiled descriptor desyncs from
  // the source arg (rarely, after a previous edit or a lagging recompile). For
  // a single-user panel the user's latest drag is authoritative, so when the
  // server reports such a conflict we retry once *without* the old-value guard.
  const old = control.value
  try {
    let res = await postSetProp(s, control.key, control.kind, value, old)
    let data: any = await resJson(res)
    if (res.status === 409 && !res.ok) {
      res = await postSetProp(s, control.key, control.kind, value, undefined)
      data = await resJson(res)
    }
    if (!res.ok || !data.ok) {
      dragSaveFailed()
      throw new Error(data.error ?? `set-prop failed (${res.status})`)
    }
    // Keep the in-panel value current so the UI doesn't regress before refresh.
    control.value = value
    dragSaveSettled()
  } catch (err) {
    dragSaveFailed()
    throw err
  }
}

async function postSetProp(
  site: EditSite,
  key: string,
  kind: string,
  value: number | string | boolean,
  old: number | string | boolean | undefined
): Promise<Response> {
  return fetch('/__sp_edit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'set-prop',
      site,
      key,
      value,
      kind,
      old: typeof old === 'string' || typeof old === 'number' || typeof old === 'boolean' ? old : undefined,
    }),
  })
}

async function resJson(res: Response): Promise<any> {
  try { return await res.json() } catch { return {} }
}

/**
 * Global selection-by-click: install once. A click on (or inside) an editable
 * element selects it and opens the properties panel immediately — no separate
 * mode toggle is required (the ⚙ button is a manual on/off override). A click
 * on empty editable space clears the selection (only while editing). Editing
 * is limited by the `deferred()` gate, which should be true only in the main
 * view during authoring, so presenting/interacting is never hijacked.
 */
export function installEditSelectionClick(deferred: () => boolean): () => void {
  const onPointerDown = (e: PointerEvent) => {
    if (selectionLocked()) return
    if (!deferred()) return
    const t = e.target as Element | null
    // Clicks on the panel's own controls must not clear the selection.
    if (t && t.closest('.sp-edit-panel')) return
    const target = editableTargetFrom(e.target)
    if (target) {
      // Auto-enable editing: a click on an editable element starts editing it.
      // `editMode` stays on afterward so a subsequent empty-space click clears
      // the selection.
      if (!spApi.editMode) spApi.editMode = true
      selectEditElement(target)
    } else if (spApi.editMode && hasEditSelection.value) {
      clearEditSelection()
    }
  }
  document.addEventListener('pointerdown', onPointerDown, true)
  watch(spApi as any, (s: any) => {
    if (!s.editMode && hasEditSelection.value) clearEditSelection()
  })
  return () => document.removeEventListener('pointerdown', onPointerDown, true)
}

/** Update local control values from the attribute (e.g. after an external edit). */
export function refreshSelectionControls() {
  const el = editSelection.element
  if (!el || !el.isConnected) return
  const list = controlsOfElement(el)
  if (list.length > 0) editSelection.controls = list
}
