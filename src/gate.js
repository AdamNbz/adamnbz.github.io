import { openModal } from './modal.js'
import { verifyLogin } from './lib/auth.js'

const CHOOSE = `
  <div class="step">
    <h2>Bạn là visitor hay là admin?</h2>
    <p class="muted">Chọn một để tiếp tục.</p>
    <div class="choices">
      <button class="choice" data-role="visitor"><i class="fa-solid fa-eye"></i><strong>Visitor</strong><span>Chỉ xem, không cần đăng nhập</span></button>
      <button class="choice" data-role="admin"><i class="fa-solid fa-user-shield"></i><strong>Admin</strong><span>Đăng nhập để chỉnh sửa</span></button>
    </div>
  </div>`

const LOGIN = `
  <form class="step">
    <h2>Admin login</h2>
    <label>Tài khoản<input name="username" autocomplete="username" required /></label>
    <label>Mật khẩu<input name="password" type="password" autocomplete="current-password" required /></label>
    <p class="error" role="alert"></p>
    <div class="actions">
      <button type="button" class="btn" data-back>Quay lại</button>
      <button class="btn primary">Đăng nhập</button>
    </div>
  </form>`

// Trả về { role: 'visitor' } hoặc { role: 'admin', password }
export function askRole() {
  return openModal(CHOOSE, {
    dismissible: false,
    className: 'gate',
    setup(dialog, close) {
      const choose = () => {
        dialog.innerHTML = CHOOSE
        dialog.querySelector('[data-role="visitor"]').onclick = () => close({ role: 'visitor' })
        dialog.querySelector('[data-role="admin"]').onclick = login
      }
      const login = () => {
        dialog.innerHTML = LOGIN
        const form = dialog.querySelector('form')
        const error = form.querySelector('.error')
        form.querySelector('[data-back]').onclick = choose
        form.onsubmit = async (event) => {
          event.preventDefault()
          const { username, password } = Object.fromEntries(new FormData(form))
          error.textContent = ''
          form.classList.remove('shake')
          if (await verifyLogin(username.trim(), password)) return close({ role: 'admin', password })
          error.textContent = 'Sai tài khoản hoặc mật khẩu.'
          void form.offsetWidth
          form.classList.add('shake')
        }
        form.username.focus()
      }
      choose()
    },
  })
}
