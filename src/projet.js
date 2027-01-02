// Page d'un projet : les apparitions et la grande image qui s'ouvre avec le défilement.
import './style.css'
import './projet.css'
import { calme, apparaitre, guetter } from './commun.js'

if (!calme) {
  apparaitre('.entree > *, .fiche > div, .partie > *, .vue, .note, .suivant .texte > *', '.vue')
  guetter()

  const affiche = document.querySelector('.affiche')
  const image = affiche.querySelector('img')
  const bouger = () => {
    const r = affiche.getBoundingClientRect()
    const k = Math.max(0, Math.min(1, (innerHeight - r.top) / innerHeight))
    image.style.transform = `translate3d(0, ${(k - 0.5) * -5}%, 0) scale(${1.16 - k * 0.08})`
  }
  addEventListener('scroll', bouger, { passive: true })
  bouger()
}
