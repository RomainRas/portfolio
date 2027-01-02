// Page d'un projet : défilement doux et apparitions.
import './polices.css'
import './projet.css'
import Lenis from 'lenis'

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('anime')
  new Lenis({ anchors: true, lerp: 0.1, autoRaf: true })

  const guet = new IntersectionObserver(
    es => es.forEach(e => {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) return
      e.target.classList.add('vu')
      guet.unobserve(e.target)
    }),
    { rootMargin: '0px 0px -4% 0px' },
  )
  document.querySelectorAll('.entree > *, .affiche > *, .fiche > div, .partie > *, .vue, .note, .suivant .texte > *').forEach(e => {
    const rang = [...e.parentElement.children].indexOf(e)
    e.classList.add('monte')
    // Dans une grille, les éléments se suivent deux par deux
    e.style.setProperty('--i', e.matches('.vue') ? rang % 2 : Math.min(rang, 5))
    guet.observe(e)
  })
}
