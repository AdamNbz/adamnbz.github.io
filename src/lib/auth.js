import { ADMIN } from '../config.js'

const encoder = new TextEncoder()
const ITERATIONS = 210_000
const toBase64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

const material = (password) =>
  crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits', 'deriveKey'])

const params = (salt) => ({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS })

export async function verifyLogin(username, password) {
  const bits = await crypto.subtle.deriveBits(params(encoder.encode('adamnbz.github.io/admin')), await material(password), 256)
  const hash = Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('')
  return username === ADMIN.username && hash === ADMIN.passwordHash
}

const aesKey = async (password, salt) =>
  crypto.subtle.deriveKey(params(salt), await material(password), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])

// Token được mã hoá bằng mật khẩu admin trước khi nằm trong localStorage.
export async function seal(secret, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(password, salt), encoder.encode(secret))
  return JSON.stringify({ salt: toBase64(salt), iv: toBase64(iv), data: toBase64(data) })
}

export async function unseal(box, password) {
  const { salt, iv, data } = JSON.parse(box)
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(iv) },
    await aesKey(password, fromBase64(salt)),
    fromBase64(data),
  )
  return new TextDecoder().decode(plain)
}
