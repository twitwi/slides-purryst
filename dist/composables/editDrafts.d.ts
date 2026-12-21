import { EditControl, EditSite } from './useEditControls';
/** The value an input renders: the draft when there is one, else the control's value. */
export declare function draftVal(c: EditControl): number | string | boolean | undefined;
/** Record a keystroke (an `input` event) as a draft. */
export declare function noteDraft(key: string, value: number | string | boolean): void;
/** Drop every draft (new target, or panel closed). */
export declare function clearDrafts(): void;
/**
 * Stable target identity for draft clearing: file + enclosing call + tag +
 * per-tag instance. `offset`/`line` are left out — they shift legitimately
 * when the server rewrites the source, which must not read as "a different
 * target" (that would erase the user's typing on every save).
 */
export declare function targetKey(site: EditSite): string;
/**
 * Install the draft lifecycle watchers. Call once from a component's setup
 * (the watchers live and die with it; the draft state itself is a module
 * singleton, cleared on target change).
 */
export declare function useEditDrafts(): void;
