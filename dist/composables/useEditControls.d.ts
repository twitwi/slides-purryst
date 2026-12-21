/** World-coordinate / source anchor for a `set-prop` write. */
export interface EditSite {
    file?: string;
    line?: number;
    offset?: number;
    fn?: string;
    ord?: number;
    /**
     * Per-tag instance ordinal (typst decks): several `#c("tag", …)` calls in
     * one slide share the enclosing slide's anchor, and this tells the edit
     * server which instance a write belongs to.
     */
    inst?: number;
    /** For pure-HTML decks: the global editable index locating the element in source. */
    editableIndex?: number;
    /** The tag of the editable element (used by the HTML writer). */
    tag?: string;
}
export interface EditControl {
    key: string;
    kind: 'range' | 'number' | 'select' | 'boolean' | 'string' | 'color' | 'rect' | string;
    value?: number | string | boolean;
    min?: number;
    max?: number;
    step?: number;
    label?: string;
    placeholder?: string;
    options?: Array<string | number>;
    default?: number | string | boolean;
}
/** Inferred placement/labeling info for the selected element. */
export interface EditSelection {
    element: HTMLElement | null;
    controls: EditControl[];
    site: EditSite;
}
/** The one element currently being edited via the panel, plus its controls. */
export declare const editSelection: {
    element: HTMLElement | null;
    controls: {
        key: string;
        kind: "range" | "number" | "select" | "boolean" | "string" | "color" | "rect" | string;
        value?: number | string | boolean | undefined;
        min?: number | undefined;
        max?: number | undefined;
        step?: number | undefined;
        label?: string | undefined;
        placeholder?: string | undefined;
        options?: Array<string | number> | undefined;
        default?: number | string | boolean | undefined;
    }[];
    site: {
        file?: string | undefined;
        line?: number | undefined;
        offset?: number | undefined;
        fn?: string | undefined;
        ord?: number
        /**
         * Per-tag instance ordinal (typst decks): several `#c("tag", …)` calls in
         * one slide share the enclosing slide's anchor, and this tells the edit
         * server which instance a write belongs to.
         */
         | undefined;
        inst?: number
        /** For pure-HTML decks: the global editable index locating the element in source. */
         | undefined;
        editableIndex?: number
        /** The tag of the editable element (used by the HTML writer). */
         | undefined;
        tag?: string | undefined;
    };
};
/** True while the properties editor is open (selection present). */
export declare const hasEditSelection: import('../../vue/dist/vue.esm-browser.js').Ref<boolean, boolean>;
export declare const rectEditActive: import('../../vue/dist/vue.esm-browser.js').Ref<boolean, boolean>;
export declare const activeRectEditId: import('../../vue/dist/vue.esm-browser.js').Ref<string | null, string | null>;
export declare function registerRectEdit(id: string, exit: () => void): () => void;
/** End every active overlay geometry-edit session (no write). */
export declare function endRectEdit(): void;
export declare function selectionGestureStart(): void;
export declare function selectionGestureEnd(): void;
/** Extract the site anchor from an editable element. */
export declare function siteOfElement(el: Element): EditSite;
/** Extract the control list from an editable element. */
export declare function controlsOfElement(el: Element): EditControl[];
/** Backfill `value` for default-only controls from the mounted instance's props. */
export declare function backfillControlValues(el: Element | null, controls: EditControl[]): EditControl[];
export declare function isEditableEl(el: Element): boolean;
/** Does `el` (or an ancestor) carry an edit descriptor? Returns the element. */
export declare function editableTargetFrom(e: EventTarget | null): Element | null;
/**
 * Select an element to edit via the panel. Reads its descriptor + site. When
 * `el` is null, clears the selection.
 */
export declare function selectEditElement(el: Element | null): void;
export declare function clearEditSelection(): void;
/** Reconcile `.sp-editable` markers with the current set of editable elements. */
export declare function syncEditableHover(): void;
/** Remove every `.sp-editable` marker (leaving authoring mode). */
export declare function clearEditableHover(): void;
/** Toggle the `body.sp-authoring` gate that CSS uses to scope the hover. */
export declare function setAuthoringHover(on: boolean): void;
/**
 * Rebind the selection to the new node carrying the same site anchor after a
 * dev-server remount (the old element is gone). Returns true when rebound.
 */
export declare function rebindSelection(root: ParentNode): boolean;
export declare function setRebindHook(hook: (root: ParentNode) => boolean): void;
/** Standard edit-mode toggle target counter/toggle entry (see core wiring). */
export declare function setEditMode(on: boolean): void;
/**
 * POST a single control value back to the `#fn(...)` call in the .typ source.
 * Auto-save: fires on control commit, reuses the shared save chip state.
 */
export declare function commitControl(control: EditControl, value: number | string | boolean, site?: EditSite): Promise<void>;
/**
 * Commit a control value to a specific element + site anchor. The panel commits
 * via `commitControl` (which targets the current selection); drag/wrapper code
 * (e.g. a custom component whose geometry lives in an `<sp-drag>` overlay) can
 * call this directly with an explicit element so the write posts to the right
 * source even when no separate panel selection is active. The optimistic
 * in-place prop patch + rollback + save-chip behaviour is identical.
 */
export declare function commitEditableElement(el: Element | null, siteIn: EditSite, control: EditControl, value: number | string | boolean): Promise<void>;
/**
 * Global selection-by-click: install once.
 *
 * Entry model:
 * - **Presentation mode** (not authoring): single clicks stay normal — nothing
 *   is hijacked. A **triple-click** on an editable element switches to
 *   **authoring** *and* enters edit mode (turns editMode on, selects the
 *   element and opens the panel).
 * - **Editing mode** (editMode on, authoring): a single click on an editable
 *   element selects it and opens the panel; a click on empty editable space
 *   clears the selection. Rect boxes are owned by their overlay layer (see the `.sp-comp-edit-layer`
 *   guard), which enters edit + select on its own press.
 *
 * Editing is limited by the `deferred()` gate, which should be true only in the
 * main view during authoring, so presenting/interacting is never hijacked.
 * `inMainView()` reports whether we're in the normal main view (not a presenter,
 * print or overview view) so the triple-click authoring entry is available even
 * when `deferred()` is false.
 */
export declare function installEditSelectionClick(deferred: () => boolean, inMainView: () => boolean): () => void;
/** Update local control values from the attribute (e.g. after an external edit). */
export declare function refreshSelectionControls(): void;
