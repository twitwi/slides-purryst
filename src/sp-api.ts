import { reactive } from 'vue'
import type { AnimCommandHandler, ActionTypeHandler } from './animCommands'
import type { ChunkDef } from './types'

export type SpApi = typeof spApi

export const spApi = reactive({
  navLocked: false,
  currentIndex: 0,
  stepIndex: 0,
  total: 0,
  effectiveLast: 0,
  effectiveTotal: 0,
  fakeEndIndices: [] as number[],
  toggleNavLock: () => {},
  goTo: (_n: number) => {},
  next: () => {},
  prev: () => {},
  nextSlide: () => {},
  prevSlide: () => {},
  export: () => {},
  // True when the descriptor-driven properties editor is active: selects any
  // element that carries a `data-sp-edit` descriptor and edits its named args
  // via the panel (rect controls additionally get on-slide drag handles).
  editMode: false,
  // True when served by the dev server (SSE connected): the edit write
  // endpoint exists, so gestures can auto-commit when they finish.
  devServer: false,
  config: {} as Record<string, unknown>,
  _animCommands: {} as Record<string, AnimCommandHandler>,
  _animActionTypes: {} as Record<string, ActionTypeHandler>,
  overview: false,
  showChunkletsBar: false,
  chunkletDefs: [] as ChunkDef[],
  chunkletMode: false,
  selectedChunklet: null as ChunkDef | null,
})

export const exportInitOptions: Record<string, unknown> = {}

// `<style>` elements injected by the framework at runtime (init `css`, global
// `sp-style`). Export copies head styles EXCEPT these, to avoid duplicating
// framework-injected CSS in the standalone output.
export const runtimeStyleEls = new Set<HTMLStyleElement>()
