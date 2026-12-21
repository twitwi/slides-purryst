export type NavMode = 'present' | 'authoring';
export interface SpStorageConfig {
    navLocked: boolean;
    navMode?: NavMode;
    overviewScale: number;
    proMode: boolean;
    logSteps: boolean;
    darkMode: 'auto' | 'light' | 'dark';
    [key: string]: unknown;
}
export declare function useStorage(): {
    [x: string]: unknown;
    navLocked: boolean;
    navMode?: NavMode | undefined;
    overviewScale: number;
    proMode: boolean;
    logSteps: boolean;
    darkMode: "auto" | "light" | "dark";
};
export declare function resetConfig(): void;
