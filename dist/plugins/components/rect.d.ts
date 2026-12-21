export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
    rotate: number;
}
/** Parse an `x|y|w|h|rotate` rect string (missing/tail fields fall back). */
export declare function parseRect(raw: string | undefined | null): Rect;
/** CSS for an absolutely-positioned region described by a parsed rect. */
export declare function rectCss(r: Rect): Record<string, string>;
/** Design-px for a prop that accepts a number or a free CSS length string. */
export declare function px(v: number | string): string;
