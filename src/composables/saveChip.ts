// Edit-save feedback chip — discrete save-feedback state shared across the
// deck. Driven by the write paths (the set-prop commit and friends) and
// settled by the dev-server SSE "update" that confirms the source file was
// picked up by the reload pipeline.
//
// Extracted from the retired legacy `sp-drag` editing machinery (this chip
// originally served only drag writes); the names here are edit-generic.

import { ref } from 'vue'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'
export const saveState = ref<SaveState>('idle')

const SAVED_FLASH_KEY = 'sp-save-saved-flash'
let savedFlashTimer: ReturnType<typeof setTimeout> | null = null
let saveStallTimer: ReturnType<typeof setTimeout> | null = null

/** Call when an edit write starts (before the POST); shows the "saving" chip. */
export function saveBegin() {
  if (savedFlashTimer) clearTimeout(savedFlashTimer)
  if (saveStallTimer) clearTimeout(saveStallTimer)
  saveState.value = 'saving'
  // Safety net: if the confirming SSE refresh never arrives, settle anyhow.
  saveStallTimer = setTimeout(() => saveSettled(), 4000)
}

/** Call when the write is confirmed and the refreshed DOM reflects it. */
export function saveSettled(persistFlash = false) {
  if (saveStallTimer) clearTimeout(saveStallTimer)
  saveState.value = 'saved'
  // Only needed when a hard reload is about to wipe the in-memory state.
  const wroteFlash = (() => {
    if (!persistFlash) return false
    try { sessionStorage.setItem(SAVED_FLASH_KEY, '1'); return true } catch { return false }
  })()
  if (savedFlashTimer) clearTimeout(savedFlashTimer)
  savedFlashTimer = setTimeout(() => {
    saveState.value = 'idle'
    if (wroteFlash) { try { sessionStorage.removeItem(SAVED_FLASH_KEY) } catch {} }
  }, 2200)
}

/** Call if the write POST fails; surfaces the error on the chip. */
export function saveFailed() {
  if (saveStallTimer) clearTimeout(saveStallTimer)
  if (savedFlashTimer) clearTimeout(savedFlashTimer)
  saveState.value = 'error'
  if (savedFlashTimer) clearTimeout(savedFlashTimer)
  savedFlashTimer = setTimeout(() => { saveState.value = 'idle' }, 4000)
}

// On a hard reload the in-memory chip state is lost; a persisted "just saved"
// flag makes the fresh page briefly show the confirmation instead of a blank.
export function consumeSavedFlash(): boolean {
  try {
    const v = sessionStorage.getItem(SAVED_FLASH_KEY)
    sessionStorage.removeItem(SAVED_FLASH_KEY)
    if (v === '1') {
      saveState.value = 'saved'
      if (savedFlashTimer) clearTimeout(savedFlashTimer)
      savedFlashTimer = setTimeout(() => { saveState.value = 'idle' }, 2200)
      return true
    }
    return false
  } catch {
    return false
  }
}