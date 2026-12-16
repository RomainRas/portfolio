// Ouverture « pipeline de déploiement » : la page se construit bloc par bloc, comme un déploiement.
// Chaque étape affiche son nom dans la barre du bas, encadre les blocs qu'elle « déploie » avec une étiquette
// (nom et taille), puis les fait apparaître. Passable (Échap) et rejouable (R ou bouton).

const STEPS = [
  { group: 1, text: '$ git push origin main', color: 'var(--violet)' },
  { group: 2, text: 'checks · HTML ✓', color: 'var(--cyan)' },
  { group: 3, text: 'lint · style ✓', color: 'var(--bleu)' },
  { group: 4, text: 'tests · 31/31 ✓', color: 'var(--ambre)' },
  { group: 5, text: 'build · vite ✓', color: 'var(--corail)' },
  { group: 6, text: 'images · optimisées ✓', color: 'var(--cyan)' },
  { group: 7, text: 'deploy → VPS', color: 'var(--violet)' },
  { group: 8, text: 'HTTPS · certificat ✓', color: 'var(--bleu)' },
  { group: 9, text: 'en ligne ✓', color: 'var(--vert)' },
]
const STEP_MS = 520

const body = document.body
const stepLabel = document.querySelector('.pipeline-step')
const bar = document.querySelector('.pipeline-progress span')
let timers = []

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Nom lisible d'un bloc pour son étiquette : identifiant, sinon première classe, sinon balise. */
function blockName(el) {
  if (el.id) return '#' + el.id
  const cls = [...el.classList].find(c => !c.startsWith('is-'))
  return cls ? '.' + cls : el.tagName.toLowerCase()
}

/** Dessine un cadre de couleur avec étiquette « nom · largeur×hauteur » autour d'un bloc visible à l'écran. */
function frame(el, color) {
  const r = el.getBoundingClientRect()
  if (r.bottom < 0 || r.top > innerHeight || r.width === 0) return
  const f = document.createElement('div')
  f.className = 'frame'
  f.style.cssText = `left:${r.left + scrollX}px;top:${r.top + scrollY}px;width:${r.width}px;height:${r.height}px;--frame:${color}`
  const label = document.createElement('b')
  label.textContent = `${blockName(el)} · ${Math.round(r.width)}×${Math.round(r.height)}`
  f.append(label)
  document.body.append(f)
  setTimeout(() => f.remove(), 1200)
}

function finish() {
  timers.forEach(clearTimeout)
  timers = []
  document.querySelectorAll('[data-build]').forEach(el => el.classList.add('is-built'))
  body.classList.remove('is-building')
  stepLabel.textContent = 'Déployé ✓ en ligne'
  bar.style.width = '100%'
  document.dispatchEvent(new CustomEvent('pipeline:done'))
}

/** Lance la construction depuis le début (au premier chargement, ou quand le visiteur la rejoue). */
export function play() {
  timers.forEach(clearTimeout)
  timers = []
  document.querySelectorAll('.frame').forEach(f => f.remove())
  if (reducedMotion()) return finish()
  scrollTo({ top: 0, behavior: 'instant' })
  document.querySelectorAll('[data-build]').forEach(el => el.classList.remove('is-built'))
  body.classList.add('is-building')
  bar.style.width = '0%'
  STEPS.forEach((step, i) => {
    timers.push(
      setTimeout(() => {
        stepLabel.textContent = step.text
        bar.style.width = `${Math.round(((i + 1) / STEPS.length) * 100)}%`
        document.querySelectorAll(`[data-build="${step.group}"]`).forEach(el => {
          el.classList.add('is-built')
          // Le cadre se pose une fois le bloc à sa place (après la transition).
          setTimeout(() => frame(el, step.color), 120)
        })
      }, 250 + i * STEP_MS),
    )
  })
  timers.push(setTimeout(finish, 250 + STEPS.length * STEP_MS + 300))
}

export function initPipeline() {
  document.querySelectorAll('[data-skip]').forEach(b => b.addEventListener('click', finish))
  document.querySelectorAll('[data-replay]').forEach(b => b.addEventListener('click', play))
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea')) return
    if (e.key === 'Escape' && body.classList.contains('is-building')) finish()
    if (e.key === 'r' || e.key === 'R') play()
  })
  // Une seule fois par visite : en revenant sur la page, le visiteur la retrouve directement construite.
  let seen = false
  try {
    seen = sessionStorage.getItem('pipeline-vu') === '1'
    sessionStorage.setItem('pipeline-vu', '1')
  } catch {
    /* Stockage indisponible (navigation privée stricte) : on joue l'ouverture. */
  }
  if (seen) finish()
  else play()
}
