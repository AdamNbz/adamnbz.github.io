import { openModal } from './modal.js'
import { esc, safeUrl } from './lib/html.js'
import { PAGES, href } from './views.js'

export function openPalette(content) {
  if (document.querySelector('dialog[open]')) return
  const items = [
    ...PAGES.map((p) => ({ label: p.label, hint: 'trang', url: href(p.id) })),
    ...content.portfolio.projects.map((p) => ({ label: p.name, hint: 'project', url: p.links[0]?.url ?? href('portfolio') })),
  ].filter((i) => i.url)

  openModal(`<input type="search" placeholder="Tìm trang, project..." aria-label="Tìm nhanh" /><ul></ul>`, {
    className: 'palette',
    setup(dialog, close) {
      const input = dialog.querySelector('input')
      const list = dialog.querySelector('ul')
      let active = 0
      const draw = () => {
        const query = input.value.trim().toLowerCase()
        const found = items.filter((i) => `${i.label} ${i.hint}`.toLowerCase().includes(query))
        active = Math.min(Math.max(active, 0), Math.max(found.length - 1, 0))
        list.innerHTML = found
          .map((i, n) => `<li><a class="${n === active ? 'active' : ''}" href="${esc(safeUrl(i.url))}" ${i.url.startsWith('#') ? '' : 'target="_blank" rel="noopener noreferrer"'}><span>${esc(i.label)}</span><small>${esc(i.hint)}</small></a></li>`)
          .join('') || '<li class="empty">Không có kết quả</li>'
        list.querySelector('.active')?.scrollIntoView({ block: 'nearest' })
      }
      input.oninput = () => { active = 0; draw() }
      input.onkeydown = (event) => {
        if (event.key === 'Enter') return list.querySelector('.active')?.click()
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
        if (!step) return
        event.preventDefault()
        active += step
        draw()
      }
      list.onclick = (event) => event.target.closest('a') && setTimeout(close)
      draw()
      input.focus()
    },
  })
}
