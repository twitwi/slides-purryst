import { Component, ComponentInternalInstance } from '../../vue/dist/vue.esm-browser.js';
export interface EditControlSpec {
    [key: string]: Record<string, unknown>;
}
/** The default edit-control spec registered for `tag`, or undefined. */
export declare function defaultEditControls(tag: string): EditControlSpec | undefined;
/**
 * Register (or replace) the default edit-control spec for `tag`. Used by
 * plugin-authored components: a component object may carry `__spEdit`, and the
 * plugin's `registerComponent` records it here so all instances are editable.
 */
export declare function registerDefaultEditControls(tag: string, comp: Component): void;
/**
 * Wrap a plugin-provided (build-time) component so its mounted instances are
 * tracked in the `mountedComponents` registry — the rect overlays, the edit
 * panel and optimistic prop patching all key off that registry. Runtime SFCs
 * get it for free from `compileSFC`'s injected setup wrapper; plugin
 * components never pass through it, so `registerComponent` wraps them here.
 *
 * The tracked instance is the INNER one (the wrapper just forwards attrs and
 * slots), so `readComponentProp` / `patchComponentProps` see the real declared
 * props. Both the wrapper and the inner component object are associated with
 * the tag, so `componentTagOf` resolves the instance whichever type it finds.
 * Idempotent per component object (the wrapper is cached on it).
 */
export declare function trackPluginComponent(tag: string, comp: Component): Component;
/** Record that `type` is the component object registered under `tag`. */
export declare function associateComponentTag(tag: string, type: object): void;
/** The registered tag name of the custom component mounted on `el`, or undefined. */
export declare function componentTagOf(el: Element | null): string | undefined;
/**
 * The `<sp-edit>` default descriptor for the *custom component* hosting `el`,
 * regardless of what element the template actually renders as its root. Falls
 * back to the element's own tag name when it isn't a mounted custom component.
 */
export declare function defaultControlsForElement(el: Element | null): EditControlSpec | undefined;
/** Fuse base editable tags with the deck's custom component tags. */
export declare function setCurrentEditableTags(tags: string[]): void;
/** Regex alternation source matching every editable tag (for locators). */
export declare function editableTagPatternSource(): string;
/** The current ordered list of editable tags (sp-drag, sp-slide, + custom tags). */
export declare function currentEditableTagsList(): string[];
/** The mounted custom-component instance whose host is `el`, or null. */
export declare function getMountedComponentAt(el: Element | null): ComponentInternalInstance | null;
/** Iterate every currently-mounted custom component instance (host + instance). */
export declare function eachMountedComponent(cb: (el: Element, instance: ComponentInternalInstance) => void): void;
/** Read the current value of a custom component's declared prop, or undefined. */
export declare function readComponentProp(el: Element | null, key: string): unknown;
/**
 * Optimistically set a prop of a mounted custom component in place. Returns
 * whether the patch was applied (the element is a tracked custom component).
 * Does not persist anywhere — callers still POST the write to source.
 */
export declare function patchComponentProps(el: Element | null, key: string, value: unknown): boolean;
export interface SFCComponentDecl {
    tag: string;
    src?: string;
    inline?: string;
}
/** Read all `data-sp-components` declarators from the page. */
export declare function readComponentDeclarators(root?: ParentNode): SFCComponentDecl[];
/** Tags declared by the page (synchronous — no source fetch). */
export declare function declaredComponentTags(root?: ParentNode): string[];
/** Fetch + compile every declared component into a `tag -> component` map. */
export declare function loadCustomComponents(decls?: SFCComponentDecl[]): Promise<Record<string, Component>>;
interface SFCBlock {
    tag: 'template' | 'script' | 'style' | 'sp-edit';
    attrs: Record<string, string>;
    content: string;
}
export declare function parseSFC(source: string): SFCBlock[];
export declare function compileSFC(source: string, tag?: string): Component;
export {};
