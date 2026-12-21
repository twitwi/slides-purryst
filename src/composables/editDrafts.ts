// Uncommitted panel input ("drafts") — keeps what the user is typing alive
// across the server round-trip.
//
// A panel commit patches the control's value optimistically, POSTs it to the
// source, and the dev server then remounts the deck; the remount rebinds the
// selection to the fresh DOM node and replaces `editSelection.controls` with
// freshly-read descriptor values. If the user kept typing in the meantime,
// that replacement would erase the in-progress input. The panel therefore
// records every keystroke as a per-field draft: the rendered input shows the
// draft when there is one, and the draft is dropped once the control catches
// up (the committed value came back from source) or the selection moves to a
// different target.
//
// This is the panel-side counterpart of `componentEditOptimistic.ts` (which
// keeps committed-but-unseen *props* alive across the same remount).

import { reactive, watch } from 'vue'
import { editSelection, type EditControl, type EditSite } from './useEditControls'

// control key -> typed-but-uncommitted value. Keyed by control key only:
// drafts are cleared wholesale when the edit target changes.
const drafts = reactive<Record<string, number | string | boolean>>({})

/** The value an input renders: the draft when there is one, else the control's value. */
export function draftVal(c: EditControl): number | string | boolean | undefined {
  return c.key in drafts ? drafts[c.key] : c.value
}

/** Record a keystroke (an `input` event) as a draft. */
export function noteDraft(key: string, value: number | string | boolean): void {
  drafts[key] = value
}

/** Drop every draft (new target, or panel closed). */
export function clearDrafts(): void {
  for (const k of Object.keys(drafts)) delete drafts[k]
}

/**
 * Drop drafts the control has caught up with: once the control's value equals
 * the draft (the committed value is back from source), the draft has served
 * its purpose. Loose comparison — a draft arrives as a string from the input
 * event, the control may hold a number (`fontSize: 48` vs `"48"`).
 */
function reconcileDrafts(controls: EditControl[]): void {
  for (const c of controls) {
    if (!(c.key in drafts)) continue
    const d = drafts[c.key]
    if (d === c.value || (d != null && c.value != null && String(d) === String(c.value))) {
      delete drafts[c.key]
    }
  }
}

/**
 * Stable target identity for draft clearing: file + enclosing call + tag +
 * per-tag instance. `offset`/`line` are left out — they shift legitimately
 * when the server rewrites the source, which must not read as "a different
 * target" (that would erase the user's typing on every save).
 */
export function targetKey(site: EditSite): string {
  return JSON.stringify([
    site.file ?? '', site.fn ?? '', site.ord ?? '',
    site.tag ?? '', site.inst ?? '', site.editableIndex ?? '',
  ])
}

/**
 * Install the draft lifecycle watchers. Call once from a component's setup
 * (the watchers live and die with it; the draft state itself is a module
 * singleton, cleared on target change).
 */
export function useEditDrafts(): void {
  // Selection moved (select / rebind / clear): drop drafts unless the new
  // selection is the same target as before (a rebind after a save keeps them).
  let lastTarget = targetKey(editSelection.site)
  watch(() => editSelection.element, () => {
    const k = targetKey(editSelection.site)
    if (k !== lastTarget) clearDrafts()
    lastTarget = k
  })
  // Control values changed or were replaced (commit, remount rebind): drop
  // the drafts that have caught up.
  watch(() => editSelection.controls, (controls) => reconcileDrafts(controls), { deep: true })
}