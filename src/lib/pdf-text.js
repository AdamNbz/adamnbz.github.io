// Đọc PDF thành các dòng chữ + link. Nhận pdfjs làm tham số để dùng chung cho browser và test.
export async function readPdf(pdfjs, data) {
  const task = pdfjs.getDocument({ data })
  const doc = await task.promise
  const lines = []
  const links = []
  try {
    for (let page = 1; page <= doc.numPages; page++) {
      const pdfPage = await doc.getPage(page)
      const { items } = await pdfPage.getTextContent()
      const rows = []
      for (const item of items) {
        if (!item.str) continue
        const y = item.transform[5]
        let row = rows.find((r) => Math.abs(r.y - y) < 3)
        if (!row) rows.push((row = { y, parts: [] }))
        row.parts.push(item)
      }
      for (const row of rows.sort((a, b) => b.y - a.y)) {
        const parts = row.parts.sort((a, b) => a.transform[4] - b.transform[4])
        const text = parts
          .map((p) => p.str)
          .join('')
          .replace(/[-]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
        if (!text) continue
        const first = parts.find((p) => p.str.trim())
        lines.push({ page, y: row.y, x: first.transform[4], size: Math.max(...parts.map((p) => p.height)), text })
      }
      for (const a of await pdfPage.getAnnotations()) {
        if (a.url) links.push({ page, x: a.rect[0], y: (a.rect[1] + a.rect[3]) / 2, url: a.url })
      }
    }
  } finally {
    await task.destroy()
  }
  links.sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x)
  return { lines, links }
}
