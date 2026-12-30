// Parser CV theo format: tên, dòng liên hệ, rồi các mục có tiêu đề (Summary, Projects, ...).
const HEADINGS = {
  summary: /^(summary|objective|profile|about me)$/i,
  education: /^(education|academic background)$/i,
  awards: /^(competitions? (&|and) awards|awards( (&|and) achievements)?|achievements|honou?rs( (&|and) awards)?)$/i,
  skills: /^(technical )?skills$/i,
  projects: /^(personal |featured )?projects$/i,
  experience: /^(work |professional )?experience$/i,
  activities: /^(extracurricular )?activities$/i,
  languages: /^languages$/i,
  interests: /^(interests|hobbies)$/i,
}

const MONTH = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?'
const DATE = `(?:${MONTH}\\s+|\\d{1,2}/)?\\d{4}`
const RANGE = new RegExp(`(${DATE}\\s*[-–—]\\s*(?:est\\.\\s*)?(?:${DATE}|Now|Present))\\s*$`, 'i')
const SINGLE = new RegExp(`(${DATE})\\s*$`, 'i')
const BULLET = /^(?:[•▪◦●‣∙*]|-(?=\s))\s*/
const URL_TEXT = /((?:https?:\/\/|(?:www\.)?github\.com\/|[\w-]+\.itch\.io\/)[^\s|()]*)\s*(?:\(([^)]*)\))?/gi

// đuôi của từ ghép thật ("block-based"): giữ dấu gạch khi nối dòng
const COMPOUND = /^(based|driven|oriented|level|time|world|end|side|like|related)\b/

const join = (a, b) => {
  if (!a) return b
  if (!/[A-Za-z]-$/.test(a) || !/^[a-z]/.test(b)) return `${a} ${b}`
  // còn lại là từ bị ngắt dòng: "In-" + "ternship"
  return COMPOUND.test(b) ? a + b : a.slice(0, -1) + b
}

const splitDate = (text, pattern, trailing = /[\s|,]+$/) => {
  const match = text.match(pattern)
  if (!match) return { rest: text, date: '' }
  const date = match[1].replace(/\s*[-–—]\s*/, ' - ').replace(/\bNow\b/i, 'Present')
  return { rest: text.slice(0, match.index).replace(trailing, ''), date }
}

const splitList = (text) =>
  text
    .split(/,(?![^()]*\))/)
    .map((s) => s.trim().replace(/\.$/, ''))
    .filter(Boolean)

const bare = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

function parseEntries(lines, links) {
  const entries = []
  let entry
  let heading = '' // dòng "Công ty | Vị trí" nằm phía trên dòng có ngày
  const margin = Math.min(...lines.map((l) => l.x))
  for (const line of lines) {
    const bullet = BULLET.test(line.text)
    const text = line.text.replace(BULLET, '')
    const { rest, date } = bullet ? { date: '' } : splitDate(text, RANGE)
    if (date) {
      const [name, ...role] = heading ? heading.split(/\s*\|\s*/) : [rest]
      const subtitle = heading ? [role.join(', '), rest].filter(Boolean).join(' · ') : ''
      entries.push((entry = { name, date, subtitle, links: [], bullets: [] }))
      heading = ''
      continue
    }
    if (!bullet && line.x <= margin + 1 && text.includes('|') && !/https?:|github\.com/i.test(text) && (!entry || entry.bullets.length)) {
      heading = text
      continue
    }
    if (!entry) {
      if (!bullet) heading = text
      continue
    }
    if (bullet) {
      entry.bullets.push(text)
      continue
    }
    const annotations = links.filter((l) => l.page === line.page && Math.abs(l.y - line.y) < 6)
    const urls = [...text.matchAll(URL_TEXT)]
    if (urls.length && (!entry.bullets.length || annotations.length)) {
      urls.forEach((m, i) => {
        // link ẩn trong PDF chính xác hơn chữ hiển thị (vd "---" bị đổi thành "—")
        const url = annotations[i]?.url ?? (/^https?:/i.test(m[1]) ? m[1] : `https://${m[1]}`)
        entry.links.push({ label: m[2] || bare(url), url })
      })
    } else if (annotations.length && !entry.bullets.length) {
      entry.links.push(...annotations.map((a) => ({ label: bare(a.url), url: a.url })))
    } else if (entry.bullets.length) {
      entry.bullets.push(join(entry.bullets.pop(), text))
    } else {
      entry.subtitle = join(entry.subtitle, text)
    }
  }
  return entries
}

function parseEducation(lines) {
  const entries = []
  let entry
  for (const line of lines) {
    const bullet = BULLET.test(line.text)
    const text = line.text.replace(BULLET, '')
    const { rest, date } = splitDate(text, RANGE)
    if (date) {
      if (!entry || entry.date) entries.push((entry = { name: rest, date, subtitle: '', bullets: [] }))
      else Object.assign(entry, { date, subtitle: join(entry.subtitle, rest) })
    } else if (entry && (bullet || /^[^:]{2,30}:/.test(text))) {
      entry.bullets.push(text)
    } else if (!entry || entry.date) {
      entries.push((entry = { name: text, date: '', subtitle: '', bullets: [] }))
    } else {
      entry.subtitle = join(entry.subtitle, text)
    }
  }
  return entries
}

function parseAwards(lines) {
  const rows = []
  let pending = ''
  for (const line of lines) {
    const { rest, date } = splitDate(line.text.replace(BULLET, ''), SINGLE)
    pending = join(pending, rest)
    if (date) {
      rows.push({ text: pending, date })
      pending = ''
    }
  }
  if (pending) rows.push({ text: pending, date: '' })
  return rows.map(({ text, date }) => {
    const [head, ...detail] = text.split(/\s+[-–—]\s+/)
    return { title: head.replace(/,\s+/, ' - '), detail: detail.join(', '), date }
  })
}

function parseSkills(lines) {
  const groups = []
  for (const line of lines) {
    const text = line.text.replace(BULLET, '')
    const match = text.match(/^([^:]{2,40}):\s*(.*)$/)
    if (match) groups.push({ name: match[1], text: match[2] })
    else if (groups.length) groups.at(-1).text = join(groups.at(-1).text, text)
  }
  return groups.map((g) => ({ name: g.name, items: splitList(g.text) }))
}

const parseLanguage = (item) => {
  const [, name, level = ''] = item.match(/^([^(:]+?)\s*(?:[(:]\s*(.*?)\)?)?$/) ?? [null, item]
  return { flag: '', name: name.trim(), level: level.charAt(0).toUpperCase() + level.slice(1) }
}

function parseActivities(lines) {
  const entries = []
  let entry
  for (const line of lines) {
    const bullet = BULLET.test(line.text)
    const { rest, date } = splitDate(line.text.replace(BULLET, ''), RANGE, /[\s|]+$/)
    if (!bullet && (rest.includes('|') || !entry)) {
      const [name, role = ''] = rest.split('|').map((s) => s.trim())
      entries.push((entry = { name, role, date, bullets: [] }))
      continue
    }
    if (date) entry.date = date
    if (bullet || !entry.bullets.length) entry.bullets.push(rest)
    else entry.bullets.push(join(entry.bullets.pop(), rest))
  }
  return entries
}

export function parseCv({ lines, links }) {
  const header = []
  const sections = {}
  let current = header
  for (const line of lines) {
    const key = Object.keys(HEADINGS).find((k) => HEADINGS[k].test(line.text.replace(/:$/, '')))
    if (key) current = sections[key] ??= []
    else current.push(line)
  }
  if (!Object.keys(sections).length) {
    throw new Error('Không nhận ra format CV (không thấy các mục như Projects, Skills, Education). PDF scan ảnh cũng không đọc được.')
  }

  const result = {}
  const headerText = header.map((l) => l.text).join(' | ')
  const name = [...header].sort((a, b) => b.size - a.size)[0]?.text
  if (name) result.name = name
  const email = headerText.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)?.[0]
  const phone = headerText.match(/(\(\+\d{1,3}\)|\+\d{1,3}|\b0)[\d\s.-]{7,}\d/)?.[0]
  if (email) result.email = email
  if (phone) result.phone = phone.trim()
  for (const { url, page, y } of links) {
    if (page !== 1 || !header.some((l) => Math.abs(l.y - y) < 8)) continue
    if (/linkedin\.com/i.test(url)) result.linkedin = url
    else if (/github\.com/i.test(url)) result.github = url
    else if (/^https?:/i.test(url)) result.website = url
  }

  if (sections.summary) result.summary = sections.summary.reduce((all, l) => join(all, l.text), '')
  if (sections.education) result.education = parseEducation(sections.education)
  if (sections.awards) result.awards = parseAwards(sections.awards)
  if (sections.projects) result.projects = parseEntries(sections.projects, links)
  if (sections.experience) result.experience = parseEntries(sections.experience, links)
  if (sections.activities) result.activities = parseActivities(sections.activities)
  if (sections.interests) {
    result.interests = sections.interests.flatMap((l) => splitList(l.text.replace(BULLET, '')))
  }

  const skills = sections.skills ? parseSkills(sections.skills) : []
  const spoken = skills.find((g) => /^languages$/i.test(g.name))
  const languages = spoken?.items ?? sections.languages?.flatMap((l) => splitList(l.text.replace(BULLET, '')))
  if (languages) result.languages = languages.map(parseLanguage)
  if (skills.length) result.skills = skills.filter((g) => g !== spoken)

  return result
}

const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
const titleCase = (s) => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
const FLAGS = { vietnamese: '🇻🇳', english: '🇬🇧', japanese: '🇯🇵', chinese: '🇨🇳', korean: '🇰🇷', french: '🇫🇷', german: '🇩🇪' }
const SECTION_NAMES = {
  education: 'Học vấn',
  experience: 'Kinh nghiệm',
  projects: 'Dự án',
  skills: 'Nhóm kỹ năng',
  languages: 'Ngôn ngữ',
  awards: 'Giải thưởng',
  activities: 'Hoạt động',
  interests: 'Sở thích',
}

// Chỉ ghi đè những gì CV thật sự có; phần còn lại (avatar, headline, location...) giữ nguyên.
export function mergeCv(cv, parsed) {
  const next = structuredClone(cv)
  const report = []
  if (parsed.name && fold(parsed.name) !== fold(cv.name)) next.name = titleCase(parsed.name)
  for (const key of ['email', 'phone', 'linkedin', 'github', 'website']) {
    const value = parsed[key]
    if (!value) continue
    const same = key === 'phone' && value.replace(/\D/g, '').slice(-9) === cv.contact.phone.replace(/\D/g, '').slice(-9)
    if (same || value === cv.contact[key]) continue
    next.contact[key] = value
    report.push(`Liên hệ: cập nhật ${key}`)
  }
  if (parsed.summary) {
    next.summary = parsed.summary
    report.push('Summary: cập nhật')
  }
  for (const [key, label] of Object.entries(SECTION_NAMES)) {
    if (!parsed[key]?.length) continue
    next[key] = parsed[key]
    report.push(`${label}: ${cv[key].length} → ${parsed[key].length}`)
  }
  if (parsed.languages) {
    for (const language of next.languages) {
      const old = cv.languages.find((l) => l.name.toLowerCase() === language.name.toLowerCase())
      language.flag = old?.flag || FLAGS[language.name.toLowerCase()] || '🌐'
    }
  }
  return { cv: next, report }
}
