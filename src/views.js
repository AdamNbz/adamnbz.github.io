import { esc, link, safeUrl } from './lib/html.js'

export const PAGES = [
  { id: 'home', label: 'home', icon: 'fa-solid fa-house' },
  { id: 'about', label: 'about me', icon: 'fa-solid fa-user' },
  { id: 'portfolio', label: 'portfolio', icon: 'fa-solid fa-code' },
  { id: 'cv', label: 'cv', icon: 'fa-solid fa-file-lines' },
  { id: 'achievements', label: 'achievements', icon: 'fa-solid fa-trophy' },
]

export const href = (id) => (id === 'home' ? '#/' : `#/${id}`)

const icon = (name) => `<i class="${esc(name)}" aria-hidden="true"></i>`
const list = (items, render) => (items ?? []).map(render).join('')
const tags = (items) => `<div class="tags">${list(items, (t) => `<span class="tag">${esc(t)}</span>`)}</div>`
const socials = (items) =>
  `<div class="socials">${list(items, (s) => link(s.url, icon(s.icon), `class="icon-btn" aria-label="${esc(s.label)}" title="${esc(s.label)}"`))}</div>`
const heading = (title, intro) =>
  `<header class="page-head reveal"><h1 class="gradient">${esc(title)}</h1>${intro ? `<p class="muted">${esc(intro)}</p>` : ''}</header>`
const section = (title, body) => (body ? `<section class="block reveal"><h2>${esc(title)}</h2>${body}</section>` : '')

const projectCard = (p, asset) => `
  <article class="card project reveal">
    ${p.image ? `<img src="${esc(safeUrl(asset(p.image)))}" alt="${esc(p.name)}" loading="lazy" />` : ''}
    <div class="row"><h3>${esc(p.name)}</h3><span class="date">${esc(p.date)}</span></div>
    <p class="muted">${esc(p.description)}</p>
    ${tags(p.tags)}
    <div class="links">${list(p.links, (l) => link(l.url, `${esc(l.label)} ${icon('fa-solid fa-arrow-up-right-from-square')}`))}</div>
  </article>`

const home = ({ profile, home, portfolio }, asset) => `
  <section class="hero">
    <div class="avatar reveal"><img src="${esc(safeUrl(asset(profile.avatar)))}" alt="${esc(profile.name)}" /></div>
    <h1 class="gradient reveal">${esc(profile.name)}</h1>
    <p class="role reveal">${esc(profile.role)}</p>
    <p class="handle reveal">${esc(profile.handle)} · ${esc(profile.pronouns)}</p>
    <div class="reveal">${socials(profile.socials)}</div>
    <p class="bio muted reveal">${esc(profile.bio)}</p>
    <div class="actions reveal">
      <a class="btn primary" href="#/about">About Me</a>
      <a class="btn" href="#/portfolio">View Projects</a>
    </div>
  </section>
  ${section('Technical Expertise', `<div class="grid three">${list(home.expertise, (e) => `
    <div class="card"><span class="card-icon">${icon(e.icon)}</span><h3>${esc(e.title)}</h3><p class="muted">${esc(e.description)}</p></div>`)}</div>`)}
  <section class="block">
    <h2 class="reveal">Featured Projects</h2>
    <div class="grid two">${list(portfolio.projects.filter((p) => p.featured), (p) => projectCard(p, asset))}</div>
    <p class="center reveal"><a class="btn" href="#/portfolio">View All Projects</a></p>
  </section>
  ${section('Get in Touch', `<p class="muted">${esc(home.contact)}</p><p>${link(`mailto:${home.email}`, `${icon('fa-solid fa-envelope')} ${esc(home.email)}`, 'class="btn"')}</p>`)}`

const about = ({ about, profile }, asset) => `
  ${heading('About Me', profile.role)}
  <div class="about-top reveal">
    <img src="${esc(safeUrl(asset(profile.avatar)))}" alt="${esc(profile.name)}" />
    <div>${list(about.paragraphs, (p) => `<p>${esc(p)}</p>`)}</div>
  </div>
  ${section('Quick facts', `<dl class="facts">${list(about.facts, (f) => `<div class="card"><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`)}</dl>`)}
  ${section('Interests', about.interests.length ? tags(about.interests) : '')}
  ${section('Find me', socials(profile.socials))}`

const portfolio = ({ portfolio }, asset) => `
  ${heading('Portfolio', portfolio.intro)}
  <div class="grid two">${list(portfolio.projects, (p) => projectCard(p, asset))}</div>`

const entries = (items) =>
  list(items, (e) => `
    <article class="entry">
      <div class="row"><h3>${esc(e.name)}</h3><span class="date">${esc(e.date)}</span></div>
      ${e.subtitle || e.role ? `<p class="subtitle">${esc(e.subtitle || e.role)}</p>` : ''}
      ${e.links?.length ? `<div class="links">${list(e.links, (l) => link(l.url, `${icon(/github\.com/i.test(l.url) ? 'fa-brands fa-github' : 'fa-solid fa-arrow-up-right-from-square')} ${esc(l.label)}`))}</div>` : ''}
      ${e.bullets?.length ? `<ul>${list(e.bullets, (b) => `<li>${esc(b).replace(/^(Tech Stack|Technologies|Role|Current GPA):/, '<strong>$1:</strong>')}</li>`)}</ul>` : ''}
    </article>`)

const cv = ({ cv }, asset) => {
  const c = cv.contact
  const contact = [
    c.email && link(`mailto:${c.email}`, `${icon('fa-solid fa-envelope')} ${esc(c.email)}`),
    c.phone && `<span>${icon('fa-solid fa-phone')} ${esc(c.phone)}</span>`,
    ...[['github', 'fa-brands fa-github'], ['linkedin', 'fa-brands fa-linkedin'], ['website', 'fa-solid fa-globe']].map(
      ([key, i]) => c[key] && link(c[key], `${icon(i)} ${esc(c[key].replace(/^https?:\/\/|\/$/g, ''))}`),
    ),
    c.location && `<span>${icon('fa-solid fa-location-dot')} ${esc(c.location)}</span>`,
  ].filter(Boolean)

  return `
  <header class="cv-head card reveal">
    <img src="${esc(safeUrl(asset(cv.avatar)))}" alt="${esc(cv.name)}" />
    <div>
      <h1 class="gradient">${esc(cv.name)}</h1>
      <p class="muted">${esc(cv.headline)}</p>
      <div class="contact">${contact.join('')}</div>
    </div>
  </header>
  ${section('Summary', cv.summary && `<p class="muted">${esc(cv.summary)}</p>`)}
  ${section('Education', entries(cv.education))}
  ${section('Experience', entries(cv.experience) || '<p class="empty">Currently seeking opportunities...</p>')}
  ${section('Projects', entries(cv.projects))}
  ${section('Technical Skills', cv.skills.length ? `<div class="grid two">${list(cv.skills, (s) => `<div class="card"><h3>${esc(s.name)}</h3>${tags(s.items)}</div>`)}</div>` : '')}
  ${section('Languages', cv.languages.length ? `<div class="grid two">${list(cv.languages, (l) => `<div class="card language"><span class="flag">${esc(l.flag)}</span><div><h3>${esc(l.name)}</h3><p class="muted">${esc(l.level)}</p></div></div>`)}</div>` : '')}
  ${section('Awards & Achievements', list(cv.awards, (a) => `<article class="entry"><div class="row"><h3>${esc(a.title)}</h3><span class="date">${esc(a.date)}</span></div><p class="subtitle">${esc(a.detail)}</p></article>`))}
  ${section('Activities', entries(cv.activities))}
  ${section('Interests', cv.interests.length ? tags(cv.interests) : '')}
  <div class="actions reveal">${list(cv.downloads, (d) => link(asset(d.file), `${icon('fa-solid fa-download')} ${esc(d.label)}`, `class="btn primary" download="${esc(d.file.split('/').pop())}"`))}</div>`
}

const achievements = ({ achievements }) => {
  const { items, intro } = achievements
  const years = [...new Set(items.map((i) => i.year))].sort().reverse()
  const stats = [
    [items.length, 'Total Awards'],
    [items.filter((i) => /national/i.test(i.category)).length, 'National Level'],
    [years.length, 'Years Active'],
  ]
  return `
  ${heading('Achievements & Awards', intro)}
  <div class="grid three stats">${list(stats, ([n, label]) => `<div class="card reveal"><strong class="gradient">${n}</strong><span class="muted">${label}</span></div>`)}</div>
  <div class="timeline">${list(years, (year) => `
    <h2 class="year reveal">${esc(year)}</h2>
    ${list(items.filter((i) => i.year === year), (a) => `
      <article class="card achievement reveal${a.featured ? ' featured' : ''}">
        <span class="card-icon">${icon(a.icon)}</span>
        <div>
          <span class="badge">${esc(a.badge)}</span>
          <h3>${esc(a.title)}</h3>
          <p class="subtitle">${esc(a.category)}</p>
          <p class="muted">${esc(a.description)}</p>
          ${tags(a.tags)}
        </div>
      </article>`)}`)}
  </div>`
}

export const VIEWS = { home, about, portfolio, cv, achievements }

export const layout = ({ site }) => `
  <header class="topbar">
    <nav class="wrap">
      <a class="brand" href="#/">${esc(site.brand)}<span>_</span></a>
      <ul class="menu">${list(PAGES, (p) => `<li><a href="${href(p.id)}" data-page="${p.id}">${p.label}</a></li>`)}</ul>
      <button class="icon-btn" data-action="palette" aria-label="Tìm nhanh" title="Tìm nhanh (Ctrl+K)">${icon('fa-solid fa-magnifying-glass')}</button>
      <button class="icon-btn menu-toggle" data-action="menu" aria-label="Menu">${icon('fa-solid fa-bars')}</button>
    </nav>
  </header>
  <main class="wrap" id="page"></main>
  <footer class="wrap">
    ${link(site.footerUrl, esc(site.footer))}
    <button class="link-btn" data-action="switch-role">${icon('fa-solid fa-user-shield')} Đổi vai trò</button>
  </footer>`
