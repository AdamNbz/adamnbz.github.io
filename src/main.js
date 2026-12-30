import '@fontsource-variable/jetbrains-mono'
import '@fortawesome/fontawesome-free/css/all.min.css'
import './style.css'
import { PAGES, VIEWS, layout } from './views.js'
import { reveal, transition, petals } from './effects.js'
import { askRole } from './gate.js'
import { openPalette } from './palette.js'

const ROLE_KEY = 'nbzzz.role'
const root = document.querySelector('#app')

const app = {
  saved: null, // bản đã publish
  content: null, // bản đang hiển thị (admin preview thì là bản nháp)
  page: 'home',
  files: new Map(), // file admin vừa upload, chưa deploy
  asset(path) {
    const upload = app.files.get(path)
    if (upload && (!upload.pending || app.content !== app.saved)) return upload.url
    return !path || /^([a-z]+:|\/)/i.test(path) ? path : `/${path}`
  },
  render({ scroll = false } = {}) {
    if (!root.querySelector('#page')) root.innerHTML = layout(app.content)
    else {
      const shell = document.createElement('div')
      shell.innerHTML = layout(app.content)
      for (const part of ['.brand', 'footer']) root.querySelector(part).replaceWith(shell.querySelector(part))
    }
    const main = root.querySelector('#page')
    main.innerHTML = VIEWS[app.page](app.content, app.asset)
    for (const a of root.querySelectorAll('.menu a')) a.toggleAttribute('aria-current', a.dataset.page === app.page)
    const label = PAGES.find((p) => p.id === app.page).label
    document.title = app.page === 'home' ? app.content.site.brand : `${label} | ${app.content.site.brand}`
    if (scroll) scrollTo({ top: 0, behavior: 'instant' })
    reveal(main)
  },
}

const route = () => {
  const id = location.hash.replace(/^#\/?/, '')
  return PAGES.some((p) => p.id === id) ? id : 'home'
}

async function enter() {
  root.inert = true
  const { role, password } = sessionStorage.getItem(ROLE_KEY) === 'visitor' ? { role: 'visitor' } : await askRole()
  root.inert = false
  // admin không được nhớ: tải lại trang là phải đăng nhập lại
  if (role === 'visitor') return sessionStorage.setItem(ROLE_KEY, role)
  const { startAdmin } = await import('./admin/admin.js')
  await startAdmin({ app, password, onExit: switchRole })
}

function switchRole() {
  sessionStorage.removeItem(ROLE_KEY)
  enter()
}

root.addEventListener('click', (event) => {
  const action = event.target.closest('[data-action]')?.dataset.action
  if (action === 'palette') openPalette(app.content)
  if (action === 'menu') root.querySelector('.menu').classList.toggle('open')
  if (action === 'switch-role') {
    if (document.body.classList.contains('admin')) document.querySelector('.admin-bar button:last-child').click()
    else switchRole()
  }
})

addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !root.inert) {
    event.preventDefault()
    openPalette(app.content)
  }
})

addEventListener('hashchange', () => {
  app.page = route()
  root.querySelector('.menu')?.classList.remove('open')
  transition(() => app.render({ scroll: true }))
  dispatchEvent(new Event('page:change'))
})

try {
  const response = await fetch('/content.json', { cache: 'no-cache' })
  if (!response.ok) throw new Error(response.status)
  app.saved = app.content = await response.json()
  app.page = route()
  app.render()
  petals()
  await enter()
} catch (error) {
  console.error(error)
  root.innerHTML = '<p class="load-error">Không tải được nội dung. Thử tải lại trang.</p>'
}
