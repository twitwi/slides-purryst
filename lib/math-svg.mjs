// Baseline / width compensation for the typst `#sp-math` SVG math
// (see typst/slides-purryst/math.typ).
//
// Typst's HTML export gives each framed equation an <svg> with *no* baseline
// information, so inline equations can only be aligned by guessing (`middle`,
// `baseline`, …). `#sp-math` therefore appends a fully transparent *italic*
// marker glyph to every inline equation: being last, its `<use>` transform
// tells us exactly where the baseline is (y) and how much width it takes
// (viewBox width - its x); its italic math style matches the equation's own
// font metrics, so it does not grow the frame box.
//
// This step, run in `cook` after `formatHtml` / `injectCetzClasses`:
//   - injects `vertical-align: -Xem` on the `.sp-math-inline` wrapper (the exact
//     baseline alignment, replacing the CSS guess),
//   - crops the viewBox / `width` attribute / em width to drop the marker
//     advance (the new width is exactly the marker's x),
//   - removes the marker `<g>` and its now-unreferenced `<symbol>`.
//
// Anything unexpected (no marker, unparsable geometry, negative results) leaves
// the formula untouched, so the CSS fallback (`--sp-math-inline-align`) still
// applies — hand-written markup and display math are never touched.

const MARKER_FILL = '#00000000'

// `<span class="sp-math-inline">` + its single `<svg>` (formatHtml keeps the
// subtree verbatim, so the structure is exactly what typst emitted).
const SPAN_RE = /<span class="sp-math-inline">(<svg\b[\s\S]*?<\/svg>)<\/span>/g

// One glyph placement: `<g transform="matrix(1 0 0 -1 X Y)"><use …/></g>`.
const USE_RE = /<g transform="matrix\(1 0 0 -1 ([\d.eE+-]+) ([\d.eE+-]+)\)"><use([^>]*?)\/><\/g>/g

// Round to 4 decimals, no trailing zeros (the values are pt/em, sub-0.0001 is
// below any rendering precision).
function fmt(n) {
  return String(Math.round(n * 10000) / 10000)
}

// The last alpha-0-filled glyph placement in an svg, with its geometry. Taking
// the *last* one keeps a deck that uses transparent fills inside its own math
// from being mistaken for the marker (the marker is always appended last).
function lastMarker(svg) {
  let last = null
  USE_RE.lastIndex = 0
  let m
  while ((m = USE_RE.exec(svg)) !== null) {
    if (!m[3].includes(`fill="${MARKER_FILL}"`)) continue
    last = {
      x: parseFloat(m[1]),
      y: parseFloat(m[2]),
      start: m.index,
      end: m.index + m[0].length,
      href: (m[3].match(/xlink:href="#([^"]+)"/) || [])[1],
    }
  }
  return last
}

export function mathSvgAlign(html) {
  return html.replace(SPAN_RE, (whole, svg) => {
    const marker = lastMarker(svg)
    if (!marker) return whole

    const vb = svg.match(/viewBox="0 0 ([\d.eE+-]+) ([\d.eE+-]+)"/)
    const style = svg.match(/style="([^"]*)"/)
    if (!vb || !style) return whole
    const [W, H] = [parseFloat(vb[1]), parseFloat(vb[2])]
    const we = parseFloat(/width:\s*([\d.eE+-]+)em/.exec(style[1])?.[1])
    const he = parseFloat(/height:\s*([\d.eE+-]+)em/.exec(style[1])?.[1])
    if (!(W > 0 && H > 0) || !isFinite(we) || !isFinite(he)) return whole

    // Baseline depth below the box bottom, and the marker advance, in em.
    const dEm = ((H - marker.y) / H) * he
    const wEm = (marker.x / W) * we
    if (!(dEm >= 0) || !(wEm >= 0) || wEm > we) return whole

    let out = svg
    // Drop the marker placement.
    out = out.slice(0, marker.start) + out.slice(marker.end)
    // Drop its symbol if nothing references it anymore.
    if (marker.href && !out.includes(`href="#${marker.href}"`)) {
      out = out.replace(new RegExp(`<symbol id="${marker.href}"[\\s\\S]*?</symbol>`), '')
    }
    // Crop the width: the marker was last, so the content ends at its origin x.
    out = out
      .replace(`viewBox="0 0 ${vb[1]} ${vb[2]}"`, `viewBox="0 0 ${fmt(marker.x)} ${vb[2]}"`)
      .replace(`width="${vb[1]}pt"`, `width="${fmt(marker.x)}pt"`)
      .replace(style[0], style[0].replace(/width:\s*[\d.eE+-]+em/, `width: ${fmt(wEm)}em`))

    const align = `vertical-align: -${fmt(dEm)}em`
    return `<span class="sp-math-inline" style="${align}">${out}</span>`
  })
}
