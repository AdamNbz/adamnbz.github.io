// Hộp thoại trên <dialog>. Trả về null nếu người dùng đóng lại.
export function openModal(html, { dismissible = true, className = '', setup } = {}) {
  const dialog = document.createElement('dialog')
  dialog.className = `modal ${className}`
  dialog.innerHTML = html
  if (!dismissible) dialog.setAttribute('closedby', 'none')
  document.body.append(dialog)

  return new Promise((resolve) => {
    const close = (value = null) => {
      dialog.onclose = null
      dialog.close()
      dialog.remove()
      resolve(value)
    }
    dialog.addEventListener('cancel', (e) => !dismissible && e.preventDefault())
    // trình duyệt vẫn có thể đóng khi bấm Esc nhiều lần: mở lại
    dialog.onclose = () => (dismissible ? close() : dialog.showModal())
    // chỉ đóng khi bấm ra ngoài hộp, không phải vào phần padding
    const outside = (e) => {
      const box = dialog.getBoundingClientRect()
      return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom
    }
    if (dismissible) dialog.addEventListener('pointerdown', (e) => e.target === dialog && outside(e) && close())
    dialog.showModal()
    setup?.(dialog, close)
  })
}
