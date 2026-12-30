import { buildForm, el } from './editor.js'
import { mergeCv } from '../lib/cv-parser.js'
import { createRepo } from '../lib/github.js'
import { seal, unseal } from '../lib/auth.js'
import { openModal } from '../modal.js'
import { esc } from '../lib/html.js'
import { REPO, CONTENT_PATH } from '../config.js'

const TOKEN_KEY = 'nbzzz.token'
const MAX_UPLOAD = 10 * 1024 * 1024
const SECTIONS = {
  home: ['profile', 'home', 'site'],
  about: ['about', 'profile'],
  portfolio: ['portfolio'],
  cv: ['cv'],
  achievements: ['achievements'],
}

const clone = (value) => structuredClone(value)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const slug = (name) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^\w.-]+/g, '_')

export async function startAdmin({ app, password, onExit }) {
  let draft = clone(app.saved)
  let repo = null
  let baseSha = null
  let busy = false
  let cvReport = null
  const opened = new WeakSet()
  // file trùng tên không làm content.json đổi, nên phải tính cả file đang chờ commit
  const pendingFiles = (json) => [...app.files].filter(([path, f]) => f.pending && json.includes(JSON.stringify(path)))
  const dirty = () => !same(draft, app.saved) || pendingFiles(JSON.stringify(draft)).length > 0
  const dropPending = () => {
    for (const [path, f] of app.files) if (f.pending) app.files.delete(path)
  }

  const toast = (message, kind = '') => {
    const note = el('div', { className: `toast ${kind}`, role: 'status', textContent: message })
    document.body.append(note)
    setTimeout(() => note.remove(), 6000)
  }

  const bar = el('div', { className: 'admin-bar' })
  const drawer = el('aside', { className: 'drawer', inert: true })
  const banner = el('div', { className: 'preview-banner', textContent: 'PREVIEW — thay đổi chưa được lưu' })
  document.body.append(banner, drawer, bar)

  const show = (content) => {
    app.content = content
    app.render()
  }
  const setPreview = (on) => {
    document.body.classList.toggle('previewing', on)
    if (on) setEditing(false)
    show(on ? draft : app.saved)
    drawBar()
  }
  const setEditing = (on) => {
    drawer.classList.toggle('open', on)
    drawer.inert = !on
    document.body.classList.toggle('editing', on)
    if (on) {
      if (document.body.classList.contains('previewing')) setPreview(false)
      drawDrawer()
    }
    drawBar()
  }

  // --- kết nối GitHub ---
  async function connect(token) {
    const candidate = createRepo(REPO, token)
    const remote = await candidate.readText(CONTENT_PATH)
    const latest = JSON.parse(remote.text)
    if (!same(latest, app.saved)) {
      if (dirty() && !confirm('GitHub có bản mới hơn. Tải bản đó và bỏ các thay đổi đang sửa?')) {
        throw new Error('Chưa kết nối: bản đang sửa cũ hơn bản trên GitHub.')
      }
      app.saved = latest
      draft = clone(latest)
      dropPending()
      show(app.saved)
    }
    repo = candidate
    baseSha = remote.sha
  }

  async function askToken() {
    const done = await openModal(`
      <form class="step">
        <h2>GitHub token</h2>
        <p class="muted">Cần để "Apply changes" commit vào repo. Tạo <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">fine-grained token</a>:
        Repository access → <b>Only select repositories</b> → ${esc(REPO.repo)}; Permissions → <b>Contents: Read and write</b>.</p>
        <label>Token<input name="token" type="password" autocomplete="off" placeholder="github_pat_..." required /></label>
        <label class="check"><input name="remember" type="checkbox" checked /><span>Nhớ trên máy này (mã hoá bằng mật khẩu admin)</span></label>
        <p class="error" role="alert"></p>
        <div class="actions">
          <button type="button" class="btn" data-forget>Xoá token đã lưu</button>
          <button class="btn primary">Kết nối</button>
        </div>
      </form>`, {
      setup(dialog, close) {
        const form = dialog.querySelector('form')
        form.querySelector('[data-forget]').onclick = () => {
          localStorage.removeItem(TOKEN_KEY)
          repo = baseSha = null
          close()
          drawBar()
          toast('Đã xoá token.')
        }
        form.onsubmit = async (event) => {
          event.preventDefault()
          const token = form.token.value.trim()
          try {
            await connect(token)
            if (form.remember.checked) localStorage.setItem(TOKEN_KEY, await seal(token, password))
            close(true)
          } catch (error) {
            form.querySelector('.error').textContent = error.message
          }
        }
      },
    })
    if (done) {
      toast('Đã kết nối GitHub.', 'ok')
      if (drawer.classList.contains('open')) drawDrawer()
    }
    drawBar()
    return done
  }

  // --- lưu ---
  async function apply() {
    if (busy || !dirty()) return
    if (!repo && !(await askToken())) return
    if (!dirty()) return
    if (!confirm('Commit các thay đổi vào nhánh main và deploy lên website?')) return
    busy = true
    drawBar()
    try {
      const snapshot = clone(draft)
      const json = JSON.stringify(snapshot, null, 2) + '\n'
      const files = [{ path: CONTENT_PATH, content: json }]
      const uploads = pendingFiles(json)
      for (const [path, { file }] of uploads) files.push({ path: `public/${path}`, content: new Uint8Array(await file.arrayBuffer()) })
      const result = await repo.commit(files, 'content: update via admin panel', { path: CONTENT_PATH, sha: baseSha })
      baseSha = result.sha
      app.saved = snapshot
      for (const [, f] of uploads) f.pending = false
      setPreview(false)
      toast('Đã lưu. Visitor sẽ thấy sau khoảng 1–2 phút khi GitHub deploy xong.', 'ok')
    } catch (error) {
      toast(error.message, 'bad')
    } finally {
      busy = false
      drawBar()
    }
  }

  function discard() {
    if (!confirm('Bỏ tất cả thay đổi chưa lưu?')) return
    draft = clone(app.saved)
    cvReport = null
    dropPending()
    setPreview(false)
    if (drawer.classList.contains('open')) drawDrawer()
  }

  // --- upload ---
  function upload(file, folder) {
    if (file.size > MAX_UPLOAD) {
      toast('File lớn hơn 10MB.', 'bad')
      return null
    }
    const path = folder === 'materials' ? `materials/${slug(file.name)}` : `${folder}/${Date.now()}-${slug(file.name)}`
    app.files.set(path, { file, url: URL.createObjectURL(file), pending: true })
    return path
  }

  function cvUploader() {
    const select = el('select', {},
      el('option', { value: 'auto', textContent: 'PDF: tự chọn nút tải theo tên file' }),
      ...draft.cv.downloads.map((d, i) => el('option', { value: String(i), textContent: `Thay file của nút "${d.label}"` })),
      el('option', { value: 'new', textContent: 'Thêm nút tải mới' }),
      el('option', { value: 'none', textContent: 'Không đính kèm PDF, chỉ lấy thông tin' }),
    )
    const input = el('input', { type: 'file', accept: 'application/pdf', className: 'picker' })
    input.onchange = async () => {
      const file = input.files[0]
      if (!file) return
      try {
        const { extractCv } = await import('./cv-extract.js')
        const { cv, report } = mergeCv(draft.cv, await extractCv(file))
        let slot = select.value
        if (slot === 'auto') {
          const index = cv.downloads.findIndex((d) => d.file === `materials/${slug(file.name)}`)
          slot = index < 0 ? 'new' : String(index)
        }
        const path = slot !== 'none' && upload(file, 'materials')
        if (path) {
          if (slot === 'new') cv.downloads.push({ label: `Download ${file.name.replace(/\.pdf$/i, '')}`, file: path })
          else cv.downloads[Number(slot)].file = path
          report.push('PDF: đã đính kèm vào nút tải')
        }
        draft.cv = cv
        cvReport = report
        drawDrawer()
        drawBar()
        toast('Đã đọc CV. Bấm Preview để kiểm tra trước khi Apply.', 'ok')
      } catch (error) {
        toast(error.message || 'Không đọc được PDF.', 'bad')
      }
    }
    input.addEventListener('click', () => (input.value = ''))
    const box = el('div', { className: 'cv-upload' },
      el('h3', { textContent: 'Tự điền từ CV (PDF)' }),
      el('p', { className: 'muted', textContent: 'Các mục có trong CV sẽ thay thế nội dung cũ; mục không có trong CV được giữ nguyên.' }),
      select,
      input,
    )
    if (cvReport) box.append(el('ul', {}, ...cvReport.map((line) => el('li', { textContent: line }))))
    return box
  }

  // --- giao diện ---
  function drawDrawer() {
    const scroll = drawer.scrollTop
    const close = el('button', { type: 'button', className: 'icon-btn', ariaLabel: 'Đóng', innerHTML: '<i class="fa-solid fa-xmark"></i>' })
    close.onclick = () => setEditing(false)
    drawer.replaceChildren(
      el('header', {}, el('h2', { textContent: `Edit: ${app.page}` }), close),
      ...[
        app.page === 'cv' && cvUploader(),
        buildForm(draft, SECTIONS[app.page], { onChange: drawBar, upload, opened }),
      ].filter(Boolean),
    )
    drawer.scrollTop = scroll
  }

  function drawBar() {
    const previewing = document.body.classList.contains('previewing')
    const button = (icon, label, run, { disabled = false, primary = false } = {}) => {
      const node = el('button', { type: 'button', className: `btn small${primary ? ' primary' : ''}`, disabled, title: label, innerHTML: `<i class="fa-solid fa-${icon}"></i><span>${label}</span>` })
      node.onclick = run
      return node
    }
    bar.replaceChildren(
      el('b', { textContent: dirty() ? 'ADMIN •' : 'ADMIN' }),
      button('pen', 'Edit', () => setEditing(!drawer.classList.contains('open'))),
      button(previewing ? 'eye-slash' : 'eye', previewing ? 'Thoát preview' : 'Preview', () => setPreview(!previewing)),
      button('floppy-disk', busy ? 'Đang lưu...' : 'Apply changes', apply, { disabled: busy || !dirty(), primary: true }),
      button('rotate-left', 'Huỷ', discard, { disabled: busy || !dirty() }),
      button('key', repo ? 'Token ✓' : 'Token', askToken),
      button('right-from-bracket', 'Thoát', exit),
    )
  }

  const onRoute = () => drawer.classList.contains('open') && drawDrawer()
  const onUnload = (event) => dirty() && event.preventDefault()
  addEventListener('page:change', onRoute)
  addEventListener('beforeunload', onUnload)

  function exit() {
    if (dirty() && !confirm('Còn thay đổi chưa lưu. Vẫn thoát?')) return
    removeEventListener('page:change', onRoute)
    removeEventListener('beforeunload', onUnload)
    dropPending()
    for (const node of [bar, drawer, banner]) node.remove()
    document.body.classList.remove('admin', 'editing', 'previewing')
    show(app.saved)
    onExit()
  }

  document.body.classList.add('admin')
  drawBar()

  const box = localStorage.getItem(TOKEN_KEY)
  if (box) {
    try {
      await connect(await unseal(box, password))
      drawBar()
    } catch (error) {
      toast(`Token đã lưu không dùng được: ${error.message}`, 'bad')
    }
  }
}
