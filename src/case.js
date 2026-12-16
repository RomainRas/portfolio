// Pages « étude de cas » : titre tapé au chargement, apparitions au défilement, chiffres qui défilent, et le même
// curseur dessiné que sur l'accueil.
import './styles.css'
import { createAgents } from './agents.js'
import { blank, restore, type } from './typing.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

/** Le titre du projet se tape lettre par lettre, suivi d'un curseur clignotant. */
function typeTitle() {
  const title = document.querySelector('.case-title')
  if (!title) return
  const caret = document.createElement('span')
  caret.className = 'caret'
  caret.setAttribute('aria-hidden', 'true')
  if (reduced) return title.append(caret)
  const text = document.createElement('span')
  text.textContent = title.textContent
  title.replaceChildren(text, caret)
  blank(text)
  type(text, 700).then(() => restore(text))
}

/** Un chiffre « 31 » défile de 0 à 31 quand il arrive à l'écran ; les textes comme « 31/31 » gardent leur forme. */
function countUp(el) {
  const match = el.textContent.match(/^(\D*)(\d+)(.*)$/)
  if (!match || reduced) return
  const [, before, value, after] = match
  const end = Number(value)
  const start = performance.now()
  const frame = now => {
    const p = Math.min(1, (now - start) / 1100)
    const eased = 1 - (1 - p) ** 3
    el.textContent = `${before}${Math.round(end * eased)}${after}`
    if (p < 1) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

function initReveal() {
  const items = document.querySelectorAll('.case-body > *, .shot, .case-stats > div, .next')
  if (reduced) return
  const observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-visible')
        entry.target.querySelectorAll('.case-stats dt, dt[data-count]').forEach(countUp)
        if (entry.target.matches('.case-stats > div')) countUp(entry.target.querySelector('dt'))
        observer.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  )
  items.forEach((el, i) => {
    el.classList.add('reveal')
    el.style.transitionDelay = `${(i % 3) * 90}ms`
    observer.observe(el)
  })
}

if (!reduced) createAgents()
typeTitle()
initReveal()
