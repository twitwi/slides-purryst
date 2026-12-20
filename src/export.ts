import { serializeResourceEntries } from './composables/resources'
import { exportInitOptions, runtimeStyleEls } from './sp-api'
import { fixVoidElementsHtml } from './composables/useSteps'
import { getContentFragments, getInitEl } from './composables/payload'

// Escape any literal `</script` in a raw-text fragment so it cannot terminate the
// re-emitted envelope early (the boot pipeline parses the content via innerHTML,
// where `&lt;` decodes back to `<`). Mirrors the guard in `wrapPage`.
function guardScriptClose(text: string): string {
  if (/<\/script/i.test(text)) {
    console.warn('[slides-purryst] export: content contains a literal "</script"; escaping it.')
    return text.replace(/<\/script/gi, '&lt;/script')
  }
  return text
}

export async function exportStandalone(): Promise<void> {
  const contentFragments = getContentFragments()
  if (contentFragments.length === 0) throw new Error('Export failed: no sp-content fragments found')

  let slidesHtml = contentFragments.join('\n').trim()
  slidesHtml = fixVoidElementsHtml(slidesHtml)

  const tmp = document.createElement('div')
  tmp.innerHTML = slidesHtml
  tmp.querySelectorAll<HTMLImageElement>('img[src]').forEach(img => {
    const src = img.getAttribute('src')
    if (!src || src.startsWith('data:') || src.startsWith('blob:')) return
    const spImg = document.createElement('sp-img')
    spImg.setAttribute('src', src)
    img.replaceWith(spImg)
  })
  slidesHtml = tmp.innerHTML

  const styles: string[] = []
  const linkEls = document.querySelectorAll('link[rel="stylesheet"]')
  for (const el of linkEls) {
    const href = el.getAttribute('href')
    if (!href) continue
    if (href.includes('slides-purryst')) continue
    try {
      const r = await fetch(new URL(href, window.location.href).href)
      if (r.ok) styles.push(await r.text())
    } catch {}
  }
  // Copy user-authored `<style>` blocks from the head (theme tweaks, etc.),
  // but not styles the framework injected at runtime (`#sp-init` css, `sp-style`
  // globals) nor Vite-injected dev styles.
  document.querySelectorAll<HTMLStyleElement>('head style').forEach(el => {
    if (runtimeStyleEls.has(el)) return
    if (el.hasAttribute('data-vite-dev-id')) return
    styles.push(el.textContent ?? '')
  })
  // Emit each live resource entry as its own canonical raw-text script carrier
  // (`data-sp-resource-kind` routes text vs binary on boot). No wholesale
  // `<`-escaping of a JSON blob — only the `</script` guard, so the HTML round-trips.
  const resourceScripts = serializeResourceEntries()
    .map(e => `<script type="text/html" data-sp-resource="${e.key}" data-sp-resource-kind="${e.kind}">\n${guardScriptClose(e.value)}\n</script>`)
    .join('\n')

  // Copy every fragment kind so the standalone deck reproduces content, config,
  // chunklet definitions and the behavior channel (chunklets were previously
  // dropped here — a bug). Raw-text payloads keep their `</` JSON escaping.
  const chunkletsHtml = Array.from(document.querySelectorAll('script.sp-chunklets'))
    .map(el => el.outerHTML).join('\n')
  const configHtml = Array.from(document.querySelectorAll('script.sp-config'))
    .map(el => el.outerHTML).join('\n')
  const initScript = getInitEl()?.outerHTML ?? ''

  // Custom SFC component declarators — copy verbatim so the standalone deck
  // knows the tag→src mapping and compiles the (inlined) sources at boot.
  const componentsHtml = Array.from(document.querySelectorAll('script[data-sp-components]'))
    .map(el => el.outerHTML).join('\n')

  // Plugin entries (`sp-plugins` carrier) — same reasoning: the boot
  // resolves the names against the bundle's factory registry.
  const pluginDeclsHtml = Array.from(document.querySelectorAll('script.sp-plugins'))
    .map(el => el.outerHTML).join('\n')

  const initOpts: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(exportInitOptions)) {
    if (v !== undefined && v !== null) initOpts[k] = v
  }
  const optsJson = JSON.stringify(initOpts, null, 2)
    .replace(/"([^"]+)":/g, '$1:')   // unquote keys

  const themeClass = Array.from(document.documentElement.classList).find(c => c.startsWith('theme-')) ?? ''
  const htmlClassAttr = themeClass ? ` class="${themeClass}"` : ''

  const html = `<!DOCTYPE html>
<html lang="en"${htmlClassAttr}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Presentation</title>
${styles.length ? `<style>\n${styles.join('\n')}\n</style>` : ''}
</head>
<body>
<div id="app"></div>
<script type="text/html" class="sp-content">
${guardScriptClose(slidesHtml)}
</script>
${chunkletsHtml}
${configHtml}
${resourceScripts}
${componentsHtml}
${pluginDeclsHtml}
${initScript}
<script src="./slides-purryst.bundle.js"></script>
<script>
(async () => { await SlidesPurryst.createSlidesPurryst(${optsJson}) })()
</script>
</body>
</html>`

  const blob = new Blob([html], { type: 'text/html' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'presentation-standalone.html'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
