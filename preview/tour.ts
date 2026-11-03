// Documentation-only annotations, rendered over the real UI before capture.
// No changes to the extension entry or to the user's preview data.
if (new URLSearchParams(location.search).has('tour')) {
  const banner = document.querySelector('body > aside') as HTMLElement | null
  if (banner) banner.style.display = 'none'
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:99999;'
  document.body.append(layer)
  const render = () => {
    const history = location.hash === '#history'
    const targets = history
      ? [['.history-heading', '1'], ['.history-summary', '2'], ['.history-calendar', '3'], ['.history-detail', '4']]
      : [['main', '1'], ['.side-todo-section', '2'], ['.site-shortcuts', '3'], ['.side-tools', '4'], ['.timeline', '5']]
    layer.replaceChildren()
    for (const [selector, number] of targets) {
      const target = document.querySelector(selector)
      if (!target) continue
      const rect = target.getBoundingClientRect()
      const box = document.createElement('div')
      box.style.cssText = `position:absolute;left:${Math.max(4, rect.left + scrollX - 8)}px;top:${Math.max(4, rect.top + scrollY - 8)}px;width:${Math.min(rect.width + 16, document.documentElement.clientWidth - Math.max(4, rect.left - 8) - 4)}px;height:${rect.height + 16}px;border:1.5px solid #467269;border-radius:6px;box-sizing:border-box;`
      const badge = document.createElement('span')
      badge.textContent = number
      badge.style.cssText = 'position:absolute;top:-12px;left:8px;background:#467269;color:white;border:2px solid #f5f4eb;border-radius:50%;width:25px;height:25px;display:grid;place-items:center;font:600 12px system-ui;'
      if (history) { badge.style.left = '-28px'; badge.style.top = '4px' }
      if (rect.top + scrollY < 20) badge.style.top = '4px'
      box.append(badge)
      layer.append(box)
    }
  }
  window.setInterval(render, 500)
  window.addEventListener('resize', render)
}
