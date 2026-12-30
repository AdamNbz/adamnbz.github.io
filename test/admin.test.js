import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRepo } from '../src/lib/github.js'
import { seal, unseal, verifyLogin } from '../src/lib/auth.js'

const fakeGitHub = (contentSha) => {
  const calls = []
  const fetchFn = async (url, { method, body }) => {
    const path = url.split('/repos/o/r')[1]
    calls.push({ method, path, body: body && JSON.parse(body) })
    const reply = path.startsWith('/git/ref/') ? { object: { sha: 'head' } }
      : path.startsWith('/contents/') ? { sha: contentSha }
      : path === '/git/commits/head' ? { tree: { sha: 'base' } }
      : path === '/git/blobs' ? { sha: `blob${calls.filter((c) => c.path === '/git/blobs').length}` }
      : { sha: 'new' }
    return { ok: true, json: async () => reply }
  }
  return { calls, repo: createRepo({ owner: 'o', repo: 'r', branch: 'main' }, 't', fetchFn) }
}

test('commit gộp các file và không force', async () => {
  const { calls, repo } = fakeGitHub('old')
  const result = await repo.commit(
    [{ path: 'public/content.json', content: '{"a":"Bảo"}' }, { path: 'public/x.pdf', content: new Uint8Array([1, 2]) }],
    'msg',
    { path: 'public/content.json', sha: 'old' },
  )
  assert.deepEqual(result, { commit: 'new', sha: 'blob1' })
  assert.equal(Buffer.from(calls.find((c) => c.path === '/git/blobs').body.content, 'base64').toString(), '{"a":"Bảo"}')
  assert.deepEqual(calls.at(-1), { method: 'PATCH', path: '/git/refs/heads/main', body: { sha: 'new' } })
})

test('commit dừng khi nội dung trên GitHub đã đổi', async () => {
  const { calls, repo } = fakeGitHub('newer')
  await assert.rejects(repo.commit([], 'msg', { path: 'public/content.json', sha: 'old' }), /đã thay đổi/)
  assert.ok(calls.every((c) => c.method === 'GET'))
})

test('token mã hoá chỉ mở được bằng đúng mật khẩu', async () => {
  const box = await seal('github_pat_example', 'right')
  assert.ok(!box.includes('github_pat_example'))
  assert.equal(await unseal(box, 'right'), 'github_pat_example')
  await assert.rejects(unseal(box, 'wrong'))
})

test('sai mật khẩu thì không vào được admin', async () => {
  assert.equal(await verifyLogin('contact.adamnguyen', 'wrong'), false)
})
