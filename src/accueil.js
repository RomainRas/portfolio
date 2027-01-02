// Accueil : la page est complète sans ce script. Il ajoute l'arrivée, la vidéo, le filtre et les apparitions.
import './style.css'
import { calme, racine, apparaitre, guetter } from './commun.js'

const video = document.querySelector('.scene video')
const MOTS = ['Bonjour', 'Hello', 'Hola', 'Ciao', 'こんにちは', 'Olá', 'مرحبا', 'Hallo', '안녕하세요', 'Salut']
const attendre = ms => new Promise(r => setTimeout(r, ms))

/** Dit bonjour dans plusieurs langues, puis ouvre l'écran en cercle. Un clic ou une touche passe la suite. */
async function arrivee() {
  const voile = document.querySelector('.bonjour')
  const mot = voile.querySelector('p')
  let passe = false
  const passer = () => (passe = true)
  addEventListener('pointerdown', passer, { once: true })
  addEventListener('keydown', passer, { once: true })
  racine.classList.add('arrivee')
  for (const [i, texte] of MOTS.entries()) {
    if (passe) break
    mot.textContent = texte
    await attendre(i === 0 ? 750 : 165)
  }
  voile.classList.add('ouvre')
  attendre(1150).then(() => racine.classList.remove('arrivee'))
  await attendre(350)
}

// ---------- Filtre des projets ----------
const cartes = document.querySelector('.cartes')
const filtres = document.querySelectorAll('[data-filtre]')
filtres.forEach(b => b.addEventListener('click', () => {
  const genre = b.dataset.filtre
  const trier = () => {
    filtres.forEach(f => f.setAttribute('aria-pressed', f === b))
    cartes.classList.toggle('filtre', Boolean(genre))
    for (const c of cartes.children) {
      c.hidden = Boolean(genre) && c.dataset.genre !== genre
      c.classList.add('vu')
    }
  }
  if (document.startViewTransition && !calme) document.startViewTransition(trier)
  else trier()
}))

if (!calme) {
  apparaitre('.nom > *, .avec, .metier h2, .trois li, .avant h2, .avant .mono, .vedette div, .filtres, .carte, .parcours h2, details, .bloc > *, .moi > *', '.carte')
  const debut = location.hash ? Promise.resolve() : arrivee()
  debut.then(() => {
    video.play().catch(() => {})
    guetter()
  })

  // La scène reste un peu en arrière, le téléphone et sa flèche flottent avec le défilement.
  const scene = document.querySelector('.scene')
  const avant = document.querySelector('.vedette')
  const tel = avant.querySelector('img')
  const bouger = () => {
    const k = Math.min(1, scrollY / innerHeight)
    scene.style.transform = `translate3d(0, ${k * 24}%, 0)`
    scene.style.opacity = Math.max(0, 1 - k * 1.3)
    const r = avant.getBoundingClientRect()
    const v = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight))
    tel.style.transform = `translate3d(0, ${v * 90}px, 0) rotate(${v * 7}deg)`
    if (k >= 1) video.pause()
    else if (video.paused && !racine.classList.contains('arrivee')) video.play().catch(() => {})
  }
  addEventListener('scroll', bouger, { passive: true })
  bouger()
}
