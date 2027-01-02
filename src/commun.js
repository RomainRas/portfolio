// Ce que toutes les pages partagent : menu, barre, défilement doux et apparitions.
import Lenis from 'lenis'

export const calme = matchMedia('(prefers-reduced-motion: reduce)').matches
export const racine = document.documentElement

// ---------- Menu du téléphone ----------
const ouvrir = document.querySelector('.ouvrir')
const menu = ouvert => {
  racine.classList.toggle('menu-ouvert', ouvert)
  ouvrir.setAttribute('aria-expanded', ouvert)
}
ouvrir.addEventListener('click', () => menu(!racine.classList.contains('menu-ouvert')))
document.querySelector('#menu').addEventListener('click', () => menu(false))
addEventListener('keydown', e => e.key === 'Escape' && menu(false))

// ---------- Barre et bouton de retour ----------
const suivre = () => racine.classList.toggle('posee', scrollY > innerHeight * 0.55)
addEventListener('scroll', suivre, { passive: true })
suivre()

if (!calme) {
  racine.classList.add('anime')
  new Lenis({ anchors: true, lerp: 0.1, autoRaf: true })
}

/** Prépare des éléments à monter en entrant dans l'écran ; ceux d'une grille se suivent deux par deux. */
export function apparaitre(selecteur, grille = ':not(*)') {
  document.querySelectorAll(selecteur).forEach(e => {
    e.classList.add('monte')
    const rang = [...e.parentElement.children].indexOf(e)
    e.style.setProperty('--i', e.matches(grille) ? rang % 2 : Math.min(rang, 5))
  })
}

/** Lance les apparitions. */
export function guetter() {
  const guet = new IntersectionObserver(
    es => es.forEach(e => {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) return
      e.target.classList.add('vu')
      guet.unobserve(e.target)
    }),
    { rootMargin: '0px 0px -4% 0px' },
  )
  document.querySelectorAll('.monte').forEach(e => guet.observe(e))
}
