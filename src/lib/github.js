const toBase64 = (data) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

const fromBase64 = (text) =>
  new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, '')), (c) => c.charCodeAt(0)))

const MESSAGES = {
  401: 'Token sai hoặc đã hết hạn.',
  403: 'Token không có quyền. Cần "Contents: Read and write" cho repo này.',
  404: 'Không tìm thấy repo/file. Kiểm tra token đã được cấp cho repo này chưa.',
  422: 'GitHub từ chối commit (nhánh vừa thay đổi?). Thử lại.',
}

export function createRepo({ owner, repo, branch }, token, fetchFn = (...args) => fetch(...args)) {
  async function call(path, method = 'GET', body) {
    const response = await fetchFn(`https://api.github.com/repos/${owner}/${repo}${path}`, {
      method,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
      body: body && JSON.stringify(body),
    })
    if (!response.ok) throw new Error(MESSAGES[response.status] ?? `GitHub lỗi ${response.status}.`)
    return response.json()
  }

  return {
    async readText(path) {
      const file = await call(`/contents/${path}?ref=${branch}`)
      return { sha: file.sha, text: fromBase64(file.content) }
    },

    // Gộp mọi file vào một commit. `expected` chặn việc ghi đè bản mới hơn trên GitHub.
    async commit(files, message, expected) {
      const head = (await call(`/git/ref/heads/${branch}`)).object.sha
      const current = await call(`/contents/${expected.path}?ref=${head}`)
      if (current.sha !== expected.sha) {
        throw new Error('Nội dung trên GitHub đã thay đổi từ lúc bạn mở. Đăng nhập lại để lấy bản mới nhất.')
      }
      const baseTree = (await call(`/git/commits/${head}`)).tree.sha
      const tree = []
      for (const file of files) {
        const blob = await call('/git/blobs', 'POST', { content: toBase64(file.content), encoding: 'base64' })
        tree.push({ path: file.path, mode: '100644', type: 'blob', sha: blob.sha })
      }
      const newTree = await call('/git/trees', 'POST', { base_tree: baseTree, tree })
      const commit = await call('/git/commits', 'POST', { message, tree: newTree.sha, parents: [head] })
      await call(`/git/refs/heads/${branch}`, 'PATCH', { sha: commit.sha })
      return { commit: commit.sha, sha: tree.find((t) => t.path === expected.path).sha }
    },
  }
}
