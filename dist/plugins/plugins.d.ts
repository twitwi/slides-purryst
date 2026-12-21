import { SlidesPlugin } from '../types';
export { bibCompactor, bibFiltering } from './bibPlugins';
export { mathTokenClass } from './mathPlugins';
export { textBoxPlugin } from './textBoxPlugin';
export declare function createPluginPack(packName: 'default'): SlidesPlugin[];
