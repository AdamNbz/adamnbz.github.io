const reduced = matchMedia('(prefers-reduced-motion: reduce)')

const observer = new IntersectionObserver(
  (entries) => {
    let order = 0
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue
      target.style.setProperty('--delay', `${order++ * 70}ms`)
      target.classList.add('in')
      observer.unobserve(target)
    }
  },
  { threshold: 0.05 },
)

export function reveal(root) {
  observer.disconnect()
  for (const element of root.querySelectorAll('.reveal')) observer.observe(element)
}

export function transition(update) {
  if (!document.startViewTransition || reduced.matches || document.hidden) return update()
  document.startViewTransition(update).ready.catch(() => {})
}

export function petals(count = 16) {
  if (reduced.matches) return
  const container = document.createElement('div')
  container.className = 'petals'
  container.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < count; i++) {
    const petal = document.createElement('i')
    const size = 6 + Math.random() * 8
    petal.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-duration:${12 + Math.random() * 12}s;animation-delay:${-Math.random() * 24}s;--sway:${40 + Math.random() * 120}px`
    container.append(petal)
  }
  document.body.append(container)
}
