/** Pointer/touch clientX/clientY. */
export declare function eventXY(e: MouseEvent | TouchEvent): {
    clientX: number;
    clientY: number;
};
/** Whole design-pixel snap used for x/y and live geometry. */
export declare const snapPx: (n: number) => number;
/** 20px grid snap used for a `shift`-resize. */
export declare const snap20: (n: number) => number;
export declare const DIR_CHANGES: Record<string, Array<'x' | 'y' | 'w' | 'h'>>;
export declare const RESIZE_DIRS: readonly ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
/**
 * Serialize live/reference rect values into the canonical `x|y|w|h|rotate`
 * string. Width/height are kept whole (an `auto` w/h passes through so a region
 * can stay unspecified until a gesture writes a real value).
 */
export declare function rectString(ix: number, iy: number, iw: number | string, ih: number | string, ir: number): string;
/** Parse a canonical `x|y|w|h|rotate` string into its parts (or null). */
export declare function parseRectString(value: string | undefined): {
    x: number;
    y: number;
    w: number | string;
    h: number | string;
    rotate: number;
} | null;
