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
