import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { readPdf } from '../src/lib/pdf-text.js'
import { parseCv, mergeCv } from '../src/lib/cv-parser.js'

// Dùng bản copy trong fixtures: admin có thể thay PDF trên site mà không làm hỏng test.
const load = async (name) =>
  parseCv(await readPdf(pdfjs, new Uint8Array(readFileSync(new URL(`fixtures/NguyenVoNgocBao_CV_${name}.pdf`, import.meta.url)))))

test('CV SWE', async () => {
  const cv = await load('SWE')
  assert.equal(cv.email, 'contact.adamnguyen@gmail.com')
  assert.equal(cv.phone, '+84 329 501 759')
  assert.equal(cv.linkedin, 'https://linkedin.com/in/bao-nguyen-nbz')
  assert.match(cv.summary, /Software Engineer Internship where/)
  assert.deepEqual(cv.education, [
    {
      name: 'VNUHCM - University of Information Technology',
      date: 'Oct 2023 - est. Dec 2027',
      subtitle: 'B.Sc. student in Information Systems & Computer Science',
      bullets: ['Current GPA: 3.1/4.0'],
    },
  ])
  assert.equal(cv.awards.length, 4)
  assert.deepEqual(cv.awards[2], {
    title: 'Honorable Mention - ICPC Vietnam National Round',
    detail: 'Informatics Olympiad, National',
    date: 'Nov 2025',
  })
  assert.deepEqual(cv.skills.map((s) => s.name), ['Programming Languages', 'Frameworks & Libraries', 'Database', 'Tools & Version Control', 'Soft Skills'])
  assert.deepEqual(cv.languages.map((l) => l.name), ['Vietnamese', 'English'])
  assert.deepEqual(cv.projects.map((p) => p.name), [
    'SEeds - AI Interview Platform',
    'InsureAssist - AI-Powered Vehicle Insurance Claim Assistant',
    'eUIT - University Student Information System',
    'Student Management Application',
  ])
  assert.deepEqual(cv.projects[0].links.map((l) => l.label), ['Frontend', 'Backend', 'AI Interview'])
  assert.equal(cv.projects[2].links[0].url, 'https://github.com/AdamNbz/eUIT---SE-APP-2025')
  assert.equal(cv.projects[0].bullets.length, 3)
  assert.equal(cv.activities[0].date, 'Oct 2024 - Present')
  assert.match(cv.activities[0].bullets[0], /team-based projects, improving planning/)
})

test('CV GameDev Fresher', async () => {
  const cv = await load('GameDevFresher')
  assert.equal(cv.name, 'NGUYỄN VÕ NGỌC BẢO')
  assert.equal(cv.experience.length, 1)
  assert.equal(cv.experience[0].name, 'Garena')
  assert.equal(cv.experience[0].subtitle, 'Game Development Intern, Regional Craftland Team · Free Fire Craftland Platform')
  assert.equal(cv.experience[0].date, 'July 2026 - Present')
  assert.equal(cv.experience[0].bullets.length, 4)
  assert.deepEqual(cv.projects.map((p) => p.name), ['Tile Adventure Lite', 'Minecraft Three.js', 'Celeste 2D Lite', 'Super Mario Bros 2D'])
  assert.match(cv.projects[1].bullets[0], /block-based/)
  assert.match(cv.summary, /3D interactive experiences/)
  assert.match(cv.activities[0].bullets[0], /projects, improving/)
  assert.equal(cv.awards.length, 4)
  assert.equal(cv.skills.length, 6)
})

test('mergeCv giữ lại những gì CV không có', async () => {
  const current = {
    name: 'x', avatar: 'images/a.png', contact: { phone: '(+84) 329 501 759', location: 'HCM' },
    education: [], experience: [], projects: [], skills: [], awards: [], activities: [], interests: ['Music'],
    languages: [{ flag: '🇻🇳', name: 'Vietnamese', level: 'Native' }],
  }
  const parsed = await load('SWE')
  const { cv, report } = mergeCv({ ...current, name: 'Nguyễn Võ Ngọc Bảo' }, parsed)
  assert.equal(cv.name, 'Nguyễn Võ Ngọc Bảo')
  assert.deepEqual(cv.interests, ['Music'])
  assert.equal(cv.avatar, current.avatar)
  assert.equal(cv.projects.length, 4)
  assert.equal(cv.languages[0].flag, '🇻🇳')
  assert.equal(cv.languages[1].flag, '🇬🇧')
  assert.equal(cv.contact.phone, '(+84) 329 501 759')
  assert.equal(cv.contact.location, 'HCM')
  assert.ok(report.length)
})
