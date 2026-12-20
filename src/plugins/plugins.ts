import type { SlidesPlugin } from '../types'
import { bibCompactor, bibFiltering } from './bibPlugins'
import { mathTokenClass } from './mathPlugins'
import { textBoxPlugin } from './textBoxPlugin'
export { bibCompactor, bibFiltering } from './bibPlugins'
export { mathTokenClass } from './mathPlugins'
export { textBoxPlugin } from './textBoxPlugin'

export function createPluginPack(packName: 'default'): SlidesPlugin[] {
    switch (packName) {
        case 'default':
        return [
            bibFiltering(),
            bibCompactor(),
            mathTokenClass(),
            textBoxPlugin(),
        ]
    default:
        throw new Error(`Unknown plugin set: ${packName}`)
    }
}
