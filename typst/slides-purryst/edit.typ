// Descriptor-driven editing layer.
//
// A component exposes its call's named arguments as edit controls by passing an
// `sp-edit` descriptor to `component()` (as a reserved `sp-edit` attr). The
// `component()` helper converts that into `data-sp-edit` (JSON: the control
// list with current values) plus `data-sp-edit-site` (JSON: the source anchor)
// so the live edit server can write a single named argument back to the exact
// `#fn(...)` call.

#import "source.typ": source-site

// Quote a string for JSON, escaping control characters.
#let _json-str(s) = {
  let out = "\""
  for ch in s {
    if ch == "\"" { out += "\\\"" }
    else if ch == "\\" { out += "\\\\" }
    else if ch == "\n" { out += "\\n" }
    else if ch == "\r" { out += "\\r" }
    else if ch == "\t" { out += "\\t" }
    else {
      out += ch
    }
  }
  out + "\""
}

// Serialize any Typst value to a JSON text snippet. Iterating a dictionary
// yields string keys, so object building is direct. Decks emit numbers and
// strings, so the exotic branches are conservative.
#let json-values(v) = {
  if type(v) == none { "null" }
  else if type(v) == bool { if v { "true" } else { "false" } }
  else if type(v) == int { str(v) }
  else if type(v) == float { str(v) }
  else if type(v) == str { _json-str(v) }
  else if type(v) == array {
    let parts = ()
    for x in v { parts.push(json-values(x)) }
    "[" + parts.join(", ") + "]"
  }
  else if type(v) == dictionary {
    let parts = ()
    for (k, x) in v { parts.push(_json-str(k) + ":" + json-values(x)) }
    "{" + parts.join(",") + "}"
  }
  else if type(v) == label { _json-str(str(v)) }
  else { "null" }
}

// Build the descriptor dictionary from a controls spec and the call's current
// named-argument values.
//
//   sp-edit((
//     "size":  (kind: "range",  min: 8,  max: 40),
//     "color": (kind: "select", options: ("red", "blue")),
//     "rbox":  (kind: "rect"),
//   ), current: (size: 16, color: "red"))
//
// `spec` is keyed by the *string* argument name; each value is a control-config
// dictionary (kind + per-kind options). `current` holds the live values, pulled
// from the component's own named args.
#let sp-edit(spec, current: (:)) = {
  let controls = ()
  for (key, cfg) in spec {
    assert(type(cfg) == dictionary, message: "sp-edit: control spec for '" + key + "' must be a dictionary")
    let kind = cfg.at("kind", default: "string")
    let ctl = (key: key, kind: kind)
    for k in ("min", "max", "step", "label", "options", "placeholder", "default") {
      if k in cfg {
        ctl.insert(k, cfg.at(k))
      }
    }
    let val = current.at(key, default: cfg.at("default", default: none))
    if val != none {
      ctl.insert("value", val)
    }
    controls.push(ctl)
  }
  (controls: controls)
}

// A convenience for authoring a component: given the full named-args dict of
// the call (from `..args`) and a spec, return the descriptor and the site dict
// merged for passing to component(). Components that already track their own
// args as strings can call `sp-edit` directly instead.
#let editable(descriptor, site: (:)) = {
  (descriptor: descriptor, site: site)
}
