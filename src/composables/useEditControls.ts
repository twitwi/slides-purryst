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
import {
  componentTagOf,
  defaultControlsForElement,
  getMountedComponentAt,
  patchComponentProps,
  currentEditableTagsList,
  type EditControlSpec,
} from './customComponents'
import { notePendingComponentProp, dropPendingComponentProp } from './componentEditOptimistic'

/** World-coordinate / source anchor for a `set-prop` write. */
export interface EditSite {
  file?: string
  line?: number
  offset?: number
  fn?: string
  ord?: number
  /** For pure-HTML decks: the global editable index locating the element in source. */
  editableIndex?: number
  /** The tag of the editable element (used by the HTML writer). */
  tag?: string
}

export interface EditControl {
  key: string
  kind: 'range' | 'number' | 'select' | 'boolean' | 'string' | 'color' | 'rect' | string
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
  // Pure-HTML deck: an element can be reached through a global editable index
  // even without a rich `#fn(...)` anchor. Fall back to the `:editable-index`
  // attribute stamped by annotateEditableWithIndex, and to the deck file on
  // `#sp-presentation[data-sp-filepath]` for the source file.
  if (typeof site.editableIndex === 'number') out.editableIndex = site.editableIndex
  const attrIndex = el.getAttribute('editable-index') ?? el.getAttribute(':editable-index')
  if (out.editableIndex === undefined && attrIndex != null && attrIndex !== '') {
    const n = parseInt(attrIndex, 10)
    if (!Number.isNaN(n)) out.editableIndex = n
  }
  if (typeof site.tag === 'string') out.tag = site.tag
  // Resolve the *registered* component tag even when the SFC's template root
  // renders as something else (e.g. `<message-box>` -> `<div class="sp-...">`),
  // so the server routes the write into the right `#c("message-box", ...)` call
  // rather than the enclosing `#slide`.
  if (out.tag === undefined) out.tag = componentTagOf(el) ?? el.tagName.toLowerCase()
  if (!out.file) {
    const fp = document.querySelector('#sp-presentation')?.getAttribute('data-sp-filepath')
    if (fp) out.file = fp
  }
  return out
}

/** Extract the control list from an editable element. */
export function controlsOfElement(el: Element): EditControl[] {
  const raw = el.getAttribute('data-sp-edit')
  const parsed = parseJson<{ controls?: unknown }>(raw)
  const list = parsed?.controls
  const baseControls: EditControl[] = []
  if (Array.isArray(list)) {
    for (const c of list) {
      if (typeof c === 'object' && c !== null && typeof (c as any).key === 'string') {
        baseControls.push(c as EditControl)
      }
    }
  }

  // Merge the per-tag default spec (from the component's `<sp-edit>` block) with
  // this instance's own controls. Instance wins per key; default-only keys are
  // appended (values are backfilled from the live instance in selectEditElement).
  //
  // A pure-HTML custom component's host carries no `data-sp-edit` attribute, so
  // `baseControls` is empty and the controls come entirely from its tag's
  // default spec — hence this must NOT short-circuit when the attribute is gone.
  const defaultSpec = defaultControlsForElement(el)
  if (!defaultSpec) return baseControls

  const byKey = new Map<string, EditControl>()
  for (const c of baseControls) byKey.set(c.key, c)
  const merged = [...baseControls]
  for (const [key, cfg] of Object.entries(defaultSpec)) {
    if (byKey.has(key)) continue
    if (!cfg || typeof cfg !== 'object') continue
    const control: EditControl = { key, kind: String(cfg.kind ?? 'string') }
    for (const k of ['min', 'max', 'step', 'label', 'options', 'placeholder', 'default'] as const) {
      if (cfg[k] !== undefined) (control as any)[k] = cfg[k]
    }
    merged.push(control)
  }
  return merged
}

/** Backfill `value` for default-only controls from the mounted instance's props. */
export function backfillControlValues(el: Element | null, controls: EditControl[]): EditControl[] {
  if (!el) return controls
  const instance = getMountedComponentAt(el)
  const props = instance?.props as Record<string, unknown> | undefined
  if (!props) return controls
  return controls.map(c => {
    if (c.value !== undefined) return c
    const v = props[c.key]
    return v === undefined ? c : { ...c, value: v as never }
  })
}

export function isEditableEl(el: Element): boolean {
  return !!el.getAttribute('data-sp-edit-site') || isDefaultEditable(el)
}

function isDefaultEditable(el: Element): boolean {
  return !!defaultControlsForElement(el) && !!getMountedComponentAt(el)
}

/** Does `el` (or an ancestor) carry an edit descriptor? Returns the element. */
export function editableTargetFrom(e: EventTarget | null): Element | null {
  if (!(e instanceof Element)) return null
  let el: Element | null = e
  while (el && el !== document.documentElement) {
    if (el.getAttribute?.('data-sp-edit')) return el
    // Pure-HTML default-editable custom component (no `data-sp-edit` attr but
    // the component's tag declares controls in its `<sp-edit>` block and it's
    // mounted). Uses the *component* tag via defaultControlsForElement, so a
    // component whose root element is a different tag still resolves.
    if (el.isConnected && defaultControlsForElement(el) && getMountedComponentAt(el)) {
      return el
    }
    el = el.parentElement
  }
  return null
}

/**
 * Select an element to edit via the panel. Reads its descriptor + site. When
 * `el` is null, clears the selection.
 */
export function selectEditElement(el: Element | null) {
  if (selectionLocked()) return
  if (el) {
    editSelection.element = el as HTMLElement
    editSelection.controls = backfillControlValues(el, controlsOfElement(el))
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
    editSelection.controls = backfillControlValues(found, controlsOfElement(found))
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
  await commitEditableElement(editSelection.element, s, control, value)
}

/**
 * Commit a control value to a specific element + site anchor. The panel commits
 * via `commitControl` (which targets the current selection); drag/wrapper code
 * (e.g. a custom component whose geometry lives in an `<sp-drag>` overlay) can
 * call this directly with an explicit element so the write posts to the right
 * source even when no separate panel selection is active. The optimistic
 * in-place prop patch + rollback + save-chip behaviour is identical.
 */
export async function commitEditableElement(
  el: Element | null,
  siteIn: EditSite,
  control: EditControl,
  value: number | string | boolean,
): Promise<void> {
  const s = siteIn
  const typstAnchor = !!(s.file && s.fn && s.ord != null)
  const htmlAnchor = !!(s.file && s.editableIndex != null)
  if (!s.file || (!typstAnchor && !htmlAnchor)) {
    dragSaveFailed()
    throw new Error(`No writable source anchor for property ${control.key}`)
  }

  // Optimistic in-place patch: if the target element is a mounted custom
  // component, update its prop immediately (no remount) so the slide reacts
  // before the server write + refresh land. The pending map lets the refresh
  // reconciler keep it consistent.
  const inst = getMountedComponentAt(el)
  const prevProp = (inst?.props as Record<string, unknown> | undefined)?.[control.key]
  const wasPatched = patchComponentProps(el, control.key, value)
  if (wasPatched && s.editableIndex != null) {
    notePendingComponentProp(s.editableIndex, control.key, value)
  }

  dragSaveBegin()
  const old = control.value
  try {
    let res = await postSetProp(s, control.key, control.kind, value, old)
    let data: any = await resJson(res)
    if (res.status === 409 && !res.ok) {
      res = await postSetProp(s, control.key, control.kind, value, undefined)
      data = await resJson(res)
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error ?? `set-prop failed (${res.status})`)
    }
    control.value = value
    dragSaveSettled()
  } catch (err) {
    // Roll the in-place patch back so the instance doesn't keep a value the
    // source rejected, and surface the error (matching the panel's intent).
    if (wasPatched && s.editableIndex != null) {
      dropPendingComponentProp(s.editableIndex, control.key)
      if (prevProp !== undefined) patchComponentProps(el, control.key, prevProp)
      else if (inst) delete (inst.props as Record<string, unknown>)[control.key]
    }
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
      // For pure-HTML decks the element is located by a global editable index
      // that the client computed over a tag set (sp-drag/sp-slide + any registered
      // custom component tags). Send that set so the server counts the same way
      // and lands on the same element.
      editableTags: site.editableIndex != null ? currentEditableTagsList() : undefined,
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
    // Clicks on the rect-overlay layer are owned by the overlays themselves
    // (each one selects its host component + enters geometry editing on a single
    // press). Letting this handler run would clear the very selection we set.
    if (t && t.closest('.sp-comp-edit-layer')) return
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
  editSelection.controls = backfillControlValues(el, controlsOfElement(el))
}
