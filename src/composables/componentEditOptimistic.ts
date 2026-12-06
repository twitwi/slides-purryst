// Optimistic prop-edit layer for mounted custom components.
//
// The live panel patches a selected component's props in place (no remount),
// then POSTs the value back to source. Between the POST confirming and the
// dev-server refresh remounting the deck, the browser may remount the element
// (typst recompile / HTML patch / reload) with the *old* source value. This
// module records those committed-but-unseen writes keyed by global editable
// index so any remount can top the freshly-mounted instances back up, and drops
// them once the incoming source actually reflects the committed value — the
// same contract as `optimisticEdits.ts` for the drag path, but for props.

import { patchComponentProps, getMountedComponentAt } from './customComponents'

export interface PropOverrides {
  [key: string]: number | string | boolean
}

// editableIndex -> committed prop overrides not yet confirmed by a refresh.
export const pendingComponentProps = new Map<number, PropOverrides>()

/** Record (or merge) a committed optimistic prop write for `editableIndex`. */
export function notePendingComponentProp(
  editableIndex: number,
  key: string,
  value: number | string | boolean,
): void {
  const cur = pendingComponentProps.get(editableIndex) ?? {}
  cur[key] = value
  pendingComponentProps.set(editableIndex, cur)
}

/** Drop a committed write for `editableIndex`/`key` (e.g. on a failed POST). */
export function dropPendingComponentProp(editableIndex: number, key: string): void {
  const cur = pendingComponentProps.get(editableIndex)
  if (!cur) return
  const { [key]: _drop, ...rest } = cur
  if (Object.keys(rest).length) pendingComponentProps.set(editableIndex, rest)
  else pendingComponentProps.delete(editableIndex)
}

/** Find the editable element with a given global editable index in `root`. */
function findByEditableIndex(root: ParentNode, index: number): Element | null {
  for (const el of Array.from(root.querySelectorAll('*'))) {
    const attr = el.getAttribute(':editable-index')
    if (attr != null && attr !== '' && parseInt(attr, 10) === index) return el
  }
  return null
}

/** Current `data-sp-edit` values carried by `el`, keyed by control key. */
function descriptorValues(el: Element): PropOverrides {
  const out: PropOverrides = {}
  let raw: string | null = null
  try { raw = el.getAttribute('data-sp-edit') } catch { return out }
  if (!raw) return out
  let parsed: { controls?: unknown }
  try { parsed = JSON.parse(raw) as { controls?: unknown } } catch { return out }
  const list = parsed?.controls
  if (!Array.isArray(list)) return out
  for (const c of list) {
    if (c && typeof c === 'object' && typeof (c as { key?: unknown }).key === 'string' &&
        (c as { value?: unknown }).value !== undefined) {
      out[(c as { key: string }).key] = (c as unknown as { value: number | string | boolean }).value
    }
  }
  return out
}

/**
 * After a remount the old host elements are gone. Re-locate each pending write's
 * element and re-apply its overrides to the freshly-mounted instance, so the
 * optimistic value survives the refresh until source confirms it. A write is
 * dropped once the element's own `data-sp-edit` current value matches it (i.e.
 * the persisted source now carries it).
 */
export function reconcileComponentProps(root: ParentNode): void {
  for (const [index, overrides] of Array.from(pendingComponentProps)) {
    const el = findByEditableIndex(root, index)
    if (!el) continue
    const seen = descriptorValues(el)
    // The freshly-remounted instance may already reflect the persisted source
    // (for default-editable tags there is no `data-sp-edit` value to compare);
    // if its prop matches the committed value, treat it as confirmed too.
    const instProps = getMountedComponentAt(el)?.props as Record<string, unknown> | undefined
    const stillPending: PropOverrides = {}
    for (const [key, value] of Object.entries(overrides)) {
      // If source (descriptor or instance) matches the committed value, confirm.
      if (seen[key] === value) continue
      if (instProps && instProps[key] === value) continue
      stillPending[key] = value
      patchComponentProps(el, key, value)
    }
    if (Object.keys(stillPending).length) pendingComponentProps.set(index, stillPending)
    else pendingComponentProps.delete(index)
  }
}
