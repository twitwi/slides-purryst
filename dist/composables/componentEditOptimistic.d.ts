export interface PropOverrides {
    [key: string]: number | string | boolean;
}
export declare const pendingComponentProps: Map<number, PropOverrides>;
/** Record (or merge) a committed optimistic prop write for `editableIndex`. */
export declare function notePendingComponentProp(editableIndex: number, key: string, value: number | string | boolean): void;
/** Drop a committed write for `editableIndex`/`key` (e.g. on a failed POST). */
export declare function dropPendingComponentProp(editableIndex: number, key: string): void;
/**
 * After a remount the old host elements are gone. Re-locate each pending write's
 * element and re-apply its overrides to the freshly-mounted instance, so the
 * optimistic value survives the refresh until source confirms it. A write is
 * dropped once the element's own `data-sp-edit` current value matches it (i.e.
 * the persisted source now carries it).
 */
export declare function reconcileComponentProps(root: ParentNode): void;
