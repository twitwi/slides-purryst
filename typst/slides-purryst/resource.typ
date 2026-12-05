// Resource entries for Typst authoring.
//
// A resource entry is a chunk of *rendered* HTML that is registered once and can
// be included later, possibly many times, e.g. inside slides. Definitions are
// written as `#add-resource("biblio.html")[#bibliography(...)]` anywhere at
// the top level of the source.
//
// Unlike chunklets (which capture source text verbatim via the preprocessor),
// the resource captures rendered content: each entry is emitted by
// `resource-defs()` as an inert `<template data-sp-resource="...">` element,
// which the build-time post-processing rewrites into the canonical raw-text
// `<script type="text/html" data-sp-resource="...">` carrier the engine reads at
// boot and seeds into the resource cache. An entry can then be included with
// `<sp-include src="name">` (or the `#slide-bib()` helper for bibliographies),
// and it resolves from the cache without any network fetch.

#let resource-state = state("sp-resource-entries", ())

// `kind` mirrors the script carrier's `data-sp-resource-kind`: "text" (default,
// rendered HTML) or "binary" (a data: URL placed into the binary resource cache).
#let add-resource(name, body, kind: "text") = {
  resource-state.update(entries => entries + ((name: name, body: body, kind: kind),))
  []
}

// Register a bibliography as a resource: `#sp-bibliography(path("demo.bib"))`
// renders the bibliography once; `#slide-bib()` then includes the cached
// rendering per slide, filtered to the references cited on the current slide.
// The `bib` argument must be a `path()` value so typst resolves it relative to
// the *calling* file (paths passed as plain strings would resolve against this
// module instead).
#let sp-bibliography(bib, name: "biblio.html", ..args) = {
  add-resource(name)[#bibliography(bib, ..args)]
}

#let resource-defs() = context {
  let entries = resource-state.get()
  for (i, e) in entries.enumerate() {
    html.elem("template", attrs: (
      "data-sp-resource": e.at("name"),
      "data-sp-resource-kind": e.at("kind"),
      "data-sp-resource-n": str(i),
    ))[
      #e.at("body")
    ]
  }
}

// Include a cached bibliography and let the runtime filter it to the
// references cited on the current slide (step-aware). The filter is a runtime
// concern: typst's HTML export assigns `loc-*` ids to entries and citations
// that cannot be known (nor matched) from CSS.
#let slide-bib(name: "biblio.html") = html.elem("sp-include", attrs: (
  src: name,
  class: "sp-bib",
))[]
