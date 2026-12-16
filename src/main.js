// Point d'entrée : styles, ouverture « pipeline », apparitions au défilement et particules du contact.
import './styles.css'
import { initPipeline } from './pipeline.js'
import { initParticles } from './particles.js'

/** Fait apparaître en douceur les cartes, la frise et les outils quand ils arrivent à l'écran. */
function initReveal() {
  const items = document.querySelectorAll('.card, .timeline li, .stack > div')
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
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

initReveal()
initPipeline()
initParticles(document.querySelector('.particles'), 'PARLONS-EN')
