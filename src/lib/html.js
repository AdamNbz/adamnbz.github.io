const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c])

// Chặn javascript:, data:... trong link do người dùng nhập hoặc lấy từ PDF.
export const safeUrl = (url) => {
  const value = String(url ?? '').trim()
  const scheme = value.match(/^([a-z][a-z\d+.-]*):/i)?.[1].toLowerCase()
  return !scheme || ['http', 'https', 'mailto', 'tel', 'blob'].includes(scheme) ? value : '#'
}

export const link = (url, inner, attrs = '') => {
  const href = safeUrl(url)
  const external = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : ''
  return `<a href="${esc(href)}"${external} ${attrs}>${inner}</a>`
}
