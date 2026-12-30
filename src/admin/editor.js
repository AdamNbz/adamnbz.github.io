// Form chỉnh sửa sinh tự động từ cấu trúc content.json.
const LINK = { label: '', url: '' }
const ENTRY = { name: '', date: '', subtitle: '', links: [], bullets: [] }

// Mẫu cho mục mới. Mảng nào có mẫu là danh sách object, còn lại là danh sách chữ.
const TEMPLATES = {
  'profile.socials': { label: '', icon: 'fa-solid fa-link', url: '' },
  'home.expertise': { icon: 'fa-solid fa-star', title: '', description: '' },
  'about.facts': { label: '', value: '' },
  'portfolio.projects': { name: '', date: '', description: '', tags: [], links: [], image: '', featured: false },
  'cv.education': { name: '', date: '', subtitle: '', bullets: [] },
  'cv.experience': ENTRY,
  'cv.projects': ENTRY,
  'cv.skills': { name: '', items: [] },
  'cv.languages': { flag: '🌐', name: '', level: '' },
  'cv.awards': { title: '', detail: '', date: '' },
  'cv.activities': { name: '', role: '', date: '', bullets: [] },
  'cv.downloads': { label: 'Download CV (PDF)', file: '' },
  'achievements.items': { year: String(new Date().getFullYear()), badge: '', title: '', category: '', icon: 'fa-solid fa-award', description: '', tags: [], featured: false },
}
const templateFor = (path) => TEMPLATES[path] ?? (path.endsWith('.links') ? LINK : null)

const LONG = ['bio', 'description', 'summary', 'contact', 'intro', 'headline']
const UPLOADS = {
  avatar: { folder: 'images/uploads', accept: 'image/png,image/jpeg,image/webp,image/gif' },
  image: { folder: 'images/uploads', accept: 'image/png,image/jpeg,image/webp,image/gif' },
  file: { folder: 'materials', accept: 'application/pdf' },
}

export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children.filter(Boolean))
  return node
}

function field(object, key, path, ctx) {
  const value = object[key]

  if (Array.isArray(value)) {
    if (templateFor(path)) return objectList(value, key, path, ctx)
    const area = el('textarea', { value: value.join('\n'), rows: Math.min(Math.max(value.length + 1, 3), 10) })
    area.oninput = () => {
      object[key] = area.value.split('\n').map((s) => s.trim()).filter(Boolean)
      ctx.onChange()
    }
    return el('label', {}, el('span', { textContent: `${key} (mỗi dòng một mục)` }), area)
  }

  if (value && typeof value === 'object') {
    return el('fieldset', {}, el('legend', { textContent: key }), ...Object.keys(value).map((k) => field(value, k, `${path}.${k}`, ctx)))
  }

  if (typeof value === 'boolean') {
    const box = el('input', { type: 'checkbox', checked: value })
    box.onchange = () => {
      object[key] = box.checked
      ctx.onChange()
    }
    return el('label', { className: 'check' }, box, el('span', { textContent: key }))
  }

  const long = LONG.includes(key) && !path.startsWith('home.contact.')
  const input = long ? el('textarea', { rows: 4 }) : el('input', { type: 'text' })
  input.value = value ?? ''
  input.oninput = () => {
    object[key] = input.value
    ctx.onChange()
  }
  const label = el('label', {}, el('span', { textContent: key }), input)

  const upload = UPLOADS[key]
  if (!upload) return label
  const picker = el('input', { type: 'file', accept: upload.accept, className: 'picker' })
  picker.onchange = () => {
    const file = picker.files[0]
    const saved = file && ctx.upload(file, upload.folder)
    if (!saved) return
    input.value = object[key] = saved
    ctx.onChange()
  }
  return el('div', { className: 'upload-field' }, label, picker)
}

function objectList(items, key, path, ctx) {
  const box = el('fieldset', {})
  const title = (item) => item.name || item.title || item.label || '(mục mới)'

  const draw = () => {
    const cards = items.map((item, index) => {
      const summary = el('summary', { textContent: title(item) })
      const tool = (icon, label, disabled, run) => {
        const button = el('button', { type: 'button', className: 'icon-btn', title: label, ariaLabel: label, disabled, innerHTML: `<i class="fa-solid fa-${icon}"></i>` })
        button.onclick = () => {
          run()
          ctx.onChange()
          draw()
        }
        return button
      }
      const card = el('details', { open: ctx.opened.has(item) }, summary,
        el('div', { className: 'item-tools' },
          tool('arrow-up', 'Đưa lên', index === 0, () => items.splice(index - 1, 0, ...items.splice(index, 1))),
          tool('arrow-down', 'Đưa xuống', index === items.length - 1, () => items.splice(index + 1, 0, ...items.splice(index, 1))),
          tool('trash', 'Xoá', false, () => items.splice(index, 1)),
        ),
        ...Object.keys(item).map((k) => field(item, k, `${path}.${k}`, ctx)),
      )
      card.ontoggle = () => (card.open ? ctx.opened.add(item) : ctx.opened.delete(item))
      card.addEventListener('input', () => (summary.textContent = title(item)))
      return card
    })
    const add = el('button', { type: 'button', className: 'btn small', textContent: '+ Thêm' })
    add.onclick = () => {
      const item = structuredClone(templateFor(path))
      items.push(item)
      ctx.opened.add(item)
      ctx.onChange()
      draw()
    }
    box.replaceChildren(el('legend', { textContent: `${key} (${items.length})` }), ...cards, add)
  }

  draw()
  return box
}

export function buildForm(draft, sections, ctx) {
  return el('form', { onsubmit: (e) => e.preventDefault() },
    ...sections.map((name) =>
      el('section', {}, el('h3', { textContent: name }), ...Object.keys(draft[name]).map((key) => field(draft[name], key, `${name}.${key}`, ctx))),
    ),
  )
}
