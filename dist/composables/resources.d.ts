import { Ref } from '../../vue/dist/vue.esm-browser.js';
export declare function setResourceIgnore(patterns: string[]): void;
export declare function getResource(src: string): Ref<string | undefined>;
export declare function getBinaryResource(src: string): Ref<string | undefined>;
export declare function preloadResource(src: string): Promise<void>;
export declare function preloadBinaryResource(src: string): Promise<void>;
export interface SerializableResourceEntry {
    key: string;
    kind: 'text' | 'binary';
    value: string;
}
export declare function serializeResourceEntries(): SerializableResourceEntry[];
export interface ResourceEntry {
    path: string;
    size: number;
    timestamp: number;
    type: 'text' | 'binary';
}
export declare function getResourceEntries(): ResourceEntry[];
export declare function invalidateTextResources(): void;
export declare function invalidateResourceByFilename(filename: string): void;
export declare function clearResources(): void;
export declare function removeResource(path: string): void;
