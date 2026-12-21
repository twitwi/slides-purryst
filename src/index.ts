export type { SPSlidesOptions, SlideData, ChunkDef, Navigation, PresenterState, Transformer, SlideRefinement, SlidesPlugin, PluginAPI, FacetName } from './types'

export { createSlidesPurryst } from './core'
export { exportStandalone } from './export'
export { spApi } from './sp-api'

export { useScale } from './composables/useScale'
export { useElementScale } from './composables/useElementScale'
export { useSteps, processSlideHtml, maybeProcessed } from './composables/useSteps'
export { useNavigation } from './composables/useNavigation'
export { useSlides, parseElementToSlides } from './composables/useSlides'
export { usePresenter } from './composables/usePresenter'
export { useStorage, resetConfig } from './composables/useStorage'
export type { SpStorageConfig } from './composables/useStorage'
export { useSlideTree } from './composables/useSlideTree'
export type { TocItem } from './composables/useSlideTree'
export { parseChunklets, parseChunkletsFromText, substituteParams, chunkPlacementMode } from './composables/useChunklets'
export type { PlacementMode } from './composables/useChunklets'

export { default as SpPresentation } from './components/SpPresentation.vue'
export { default as SpSlide } from './components/SpSlide.vue'
export { default as SpAlternatives } from './components/SpAlternatives.vue'
export { default as SpAnim } from './components/SpAnim.vue'

export { default as SpImg } from './components/SpImg.vue'
export { default as SpInclude } from './components/SpInclude.vue'
export { default as SpSvg } from './components/SpSvg.vue'
export { default as SpStyle } from './components/SpStyle.vue'
export { default as SpToc } from './components/SpToc.vue'
export { default as SpSlideSource } from './components/SpSlideSource.vue'
export { default as SpBib } from './components/SpBib.vue'

export { useKeymap, createDefaultKeymap, bind } from './keymap'
export type { Keymap, KeymapSetupFn, KeyContext, BindOptions } from './keymap'

export { registry, definePlugin, injectStyle } from './plugin'

// Plugin factories — decks that replace the default pack with an explicit
// `plugins:` list (the escape hatch) pull the component plugins they need
// from here (`plugins: [dragPlugin(), ...]`).
export { dragPlugin } from './plugins/dragPlugin'
export { textBoxPlugin } from './plugins/textBoxPlugin'

export { parseArgs, registerAnimCommand, registerAnimActionType, listAnimCommands, listAnimActionTypes } from './animCommands'
export type { AnimAction, AnimCommandHandler, ActionTypeHandler } from './animCommands'

export * from './transformers/svg'