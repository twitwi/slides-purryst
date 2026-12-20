#import "slide.typ": slide
#import "steps.typ": step, steps
#import "jump.typ": jump, meanwhile, pause
#import "alternatives.typ": alternatives
#import "include.typ": include-fragment
#import "drag.typ": drag
#import "anim.typ": anim
#import "notes.typ": notes
#import "toc.typ": toc
#import "style.typ": style
#import "component.typ": component
#import "codeblock.typ": codeblock
#import "math.typ": sp-math, sp-math-svg
#import "source.typ": source
#import "slide-source.typ": slide-source
#import "chunklet.typ": chunklet, chunklet-defs
#import "resource.typ": add-resource, resource-defs, slide-bib, sp-bibliography
#import "component.typ": sp-components, component-defs
#import "init.typ": sp-init, merge-config, sp-init-defs
#import "plugins/registry.typ": plugin-defs, register-plugin
#import "plugins/text-box.typ": text-box
#import "main.typ": slides-purryst-presentation
#import "edit.typ": sp-edit
#import "common-tags.typ": *

// "no-source-slide" is to make a "source transparent" slide (for #drag, #chunklets, etc),
// typically used in a secondary .typ file that defines a function that creates a slide.
#let no-source-slide = slide


