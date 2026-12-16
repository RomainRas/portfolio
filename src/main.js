// Point d'entrée : styles, particules du contact, construction de la page et apparitions au défilement.
import './styles.css'
import { initParticles } from './particles.js'
import { initBuild } from './build.js'

/** Fait apparaître en douceur les cartes, la frise et les outils quand ils arrivent à l'écran (visites suivantes). */
function initReveal() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const items = document.querySelectorAll('.card, .timeline li, .stack > div')
  const observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      }
    },
    { rootMargin: '0px 0px -10% 0px' },
  )
  items.forEach((el, i) => {
    el.classList.add('reveal')
    el.style.transitionDelay = `${(i % 4) * 80}ms`
    observer.observe(el)
  })
}

const particles = initParticles(document.querySelector('.particles'), 'PARLONS-EN')
initReveal()
initBuild({ particles })
