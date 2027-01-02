// Accueil en 3D. Le texte s'affiche tout de suite ; la scène (Three.js) arrive ensuite, et la page reste complète sans elle.
import './style.css'

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const root = document.documentElement

/** Chaque bloc fait entrer ses éléments l'un après l'autre, une seule fois. */
function initReveal() {
  const groups = document.querySelectorAll('.hero, .step, .entete, .projet-texte, .parcours-texte, .frise li, .contact-texte')
  const observer = new IntersectionObserver(
    entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        for (const el of target.children) el.classList.add('vu')
        observer.unobserve(target)
      }
    },
    { rootMargin: '0px 0px -18% 0px' },
  )
  for (const group of groups) {
    ;[...group.children].forEach((el, i) => {
      el.classList.add('monte')
      el.style.setProperty('--i', i)
    })
    observer.observe(group)
  }
  root.classList.add('anime')
}

function hasWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

if (!reduced) initReveal()
if (hasWebGL()) {
  import('./scene.js')
    .then(({ startScene }) => startScene(document.querySelector('.scene'), { reduced }))
    .then(() => root.classList.add('webgl'))
    .catch(error => console.error('Scène 3D indisponible', error))
}
