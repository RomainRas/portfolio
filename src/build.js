// Chef d'orchestre de l'ouverture : la page est construite sous les yeux du visiteur par les jobs du pipeline.
//   1. git push   : écran noir, logo, les jobs tournent autour.
//   2. maquette   : toute la page apparaît en squelette, chaque bloc avec ses dimensions.
//   3. contenu    : les jobs remplissent les blocs un par un, le texte se tape, la page défile toute seule.
//   4. police     : les titres passent de la police « machine à écrire » à la police condensée.
//   5. couleur    : tout était gris, le vert s'allume.
//   6. mouvement  : le terminal et les illustrations s'animent.
//   7. deploy     : les jobs rejoignent le contact et forment « PARLONS-EN ».
// Commandes : Espace (pause), 1/2/3 (vitesse), A (défilement automatique), M (son), R (rejouer), Échap (passer).

import { createAgents } from './agents.js'
import { blank, restore, type } from './typing.js'
import { sound } from './sound.js'

// Blocs construits, dans l'ordre de la page. « text » : le texte est tapé ; « fill » : le bloc est posé d'un coup ;
// « card » : l'illustration se dessine puis le titre et la description sont tapés.
const BLOCKS = [
  ['.brand', 'fill'],
  ['.nav nav li', 'text'],
  ['.status', 'fill'],
  ['.hero-word', 'text'],
  ['.hello', 'text'],
  ['.hero-name', 'text'],
  ['.role', 'text'],
  ['.lede', 'text'],
  ['.hero .cta a', 'fill'],
  ['.hero-visual', 'fill'],
  ['#now-title', 'text'],
  ['.now li', 'text'],
  ['.stats > div', 'text'],
  ['#parcours-title', 'text'],
  ['.about-text p', 'text'],
  ['.about blockquote', 'text'],
  ['.timeline li', 'text'],
  ['#realisations-title', 'text'],
  ['.section-lede', 'text'],
  ['.card', 'card'],
  ['#stack-title', 'text'],
  ['.stack > div', 'fill'],
  ['.contact-title', 'text'],
  ['.contact-lede', 'text'],
  ['#contact .cta a', 'fill'],
  ['.footer p', 'text'],
]
const PHASE_CLASSES = ['building', 'build-gray', 'build-mono', 'build-still']

class Cancelled extends Error {}

export function initBuild({ particles }) {
  const root = document.documentElement
  const hud = document.querySelector('.hud')
  const stepLabel = hud.querySelector('.hud-step')
  const bar = hud.querySelector('.hud-progress span')
  const countEl = hud.querySelector('[data-count]')
  const totalEl = hud.querySelector('[data-total]')
  const playBtn = hud.querySelector('[data-action="play"]')
  const autoBtn = hud.querySelector('[data-action="auto"]')
  const speedBtn = hud.querySelector('[data-action="speed"]')
  const soundBtn = hud.querySelector('[data-action="sound"]')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const agents = reduced ? null : createAgents()

  let token = 0 // change à chaque lancement : les étapes d'un ancien lancement s'arrêtent d'elles-mêmes
  let speed = 1
  let paused = false
  let auto = true
  let layer = null
  let blocks = []
  let done = 0

  // ---------- Outils de temps : vitesse, pause, annulation ----------
  const check = t => {
    if (t !== token) throw new Cancelled()
  }
  async function wait(ms, t) {
    let left = ms
    while (left > 0) {
      check(t)
      const slice = Math.min(left, 50)
      await new Promise(r => setTimeout(r, slice))
      if (!paused) left -= slice * speed
    }
    check(t)
  }

  function setStep(text, progress) {
    stepLabel.textContent = text
    if (progress !== undefined) bar.style.width = `${Math.round(progress * 100)}%`
  }

  /** Fait défiler la page pour garder le bloc travaillé en vue (si le défilement automatique est actif). */
  function follow(el) {
    if (!auto) return
    const r = el.getBoundingClientRect()
    if (r.top < 90 || r.bottom > innerHeight - 110) {
      scrollTo({ top: scrollY + r.top - innerHeight * 0.32, behavior: 'smooth' })
    }
  }

  // ---------- Préparation : blocs masqués, texte vidé, squelettes ----------
  function collect() {
    const list = []
    BLOCKS.forEach(([sel, kind]) => document.querySelectorAll(sel).forEach(el => list.push({ el, kind })))
    list.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    return list
  }

  function textTargets(b) {
    return b.kind === 'card' ? [...b.el.querySelectorAll('h3, .card-body > p:not(.tag):not(.links)')] : [b.el]
  }

  function prepare() {
    blocks = collect()
    root.classList.add(...PHASE_CLASSES)
    // Mesure dans l'état « police machine à écrire », puis fige la taille de chaque bloc avant de vider son texte.
    blocks.forEach(b => {
      const r = b.el.getBoundingClientRect()
      b.rect = { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }
      b.el.style.minHeight = `${r.height}px`
      if (getComputedStyle(b.el).display.startsWith('inline')) b.el.style.minWidth = `${r.width}px`
      b.el.classList.add('bk-wait')
      if (b.kind !== 'fill') textTargets(b).forEach(blank)
    })
    layer?.remove()
    layer = document.createElement('div')
    layer.className = 'skeleton-layer'
    layer.setAttribute('aria-hidden', 'true')
    document.body.append(layer)
    totalEl.textContent = blocks.length
    countEl.textContent = '0'
    done = 0
    particles.hide()
  }

  function drawSkeletons(t) {
    return Promise.all(
      blocks.map(async (b, i) => {
        await wait(i * 18, t)
        const box = document.createElement('div')
        box.className = 'skel'
        box.style.cssText = `left:${b.rect.x}px;top:${b.rect.y}px;width:${b.rect.w}px;height:${b.rect.h}px`
        const label = document.createElement('b')
        label.textContent = `${Math.round(b.rect.w)}×${Math.round(b.rect.h)}`
        box.append(label)
        layer.append(box)
        b.skel = box
      }),
    )
  }

  /** Un job prend un bloc : il y vole, le pose, tape son texte, puis repart. */
  async function buildBlock(b, t) {
    follow(b.el)
    const job = agents.send(b.el)
    await wait(420, t)
    b.skel?.classList.add('gone')
    b.el.classList.remove('bk-wait')
    b.el.classList.add('bk-in')
    sound.pop()
    if (b.kind === 'card') b.el.querySelector('.art')?.classList.add('wipe')
    if (b.kind !== 'fill') {
      for (const el of textTargets(b)) {
        check(t)
        await type(el, 650 / speed, sound.tick, () => t === token)
      }
    } else await wait(260, t)
    check(t)
    agents.release(job)
    done += 1
    countEl.textContent = done
    setStep(`contenu · ${b.kind === 'card' ? 'réalisation' : 'bloc'} ${done}/${blocks.length}`, 0.15 + (done / blocks.length) * 0.6)
  }

  /** Deux jobs travaillent en parallèle, chacun prend le bloc suivant de la file. */
  async function fillAll(t) {
    let next = 0
    const worker = async () => {
      while (next < blocks.length) {
        const b = blocks[next++]
        await buildBlock(b, t)
      }
    }
    await Promise.all([worker(), worker()])
  }

  // ---------- Déroulé complet ----------
  async function run() {
    if (reduced) return finish()
    if (root.classList.contains('building')) finish()
    const t = ++token
    paused = false
    scrollTo({ top: 0, behavior: 'instant' })
    prepare()
    updateButtons()
    try {
      root.classList.add('build-boot')
      agents.orbit()
      setStep('$ git push origin main', 0.02)
      await wait(1700, t)

      root.classList.remove('build-boot')
      agents.work()
      setStep(`maquette · ${blocks.length} blocs`, 0.08)
      await drawSkeletons(t)
      await wait(700, t)

      await fillAll(t)
      layer.replaceChildren()

      setStep('police · titres condensés', 0.8)
      if (auto) scrollTo({ top: 0, behavior: 'smooth' })
      await wait(500, t)
      root.classList.remove('build-mono')
      sound.pop()
      await wait(900, t)

      setStep('style · couleurs', 0.88)
      root.classList.remove('build-gray')
      await wait(1300, t)

      setStep('mouvement · animations', 0.94)
      root.classList.remove('build-still')
      await wait(900, t)

      setStep('deploy → VPS', 0.97)
      const contact = document.getElementById('contact')
      if (auto) scrollTo({ top: contact.offsetTop - 40, behavior: 'smooth' })
      await wait(900, t)
      particles.assemble(agents.positions())
      agents.hide()
      await wait(2000, t)
      finish()
      sound.done()
    } catch (e) {
      if (!(e instanceof Cancelled)) throw e
    }
  }

  /** Met la page dans son état final, d'un coup (fin normale, Échap, ou visite déjà vue). */
  function finish() {
    token++
    root.classList.remove(...PHASE_CLASSES, 'build-boot')
    blocks.forEach(b => {
      b.el.classList.remove('bk-wait', 'bk-in')
      b.el.style.minHeight = ''
      b.el.style.minWidth = ''
      textTargets(b).forEach(restore)
    })
    layer?.remove()
    layer = null
    agents?.hide()
    particles.show()
    setStep('deploy ✓ en ligne', 1)
    countEl.textContent = blocks.length || countEl.textContent
    paused = false
    updateButtons()
  }

  // ---------- Barre de commandes ----------
  function updateButtons() {
    const building = root.classList.contains('building')
    hud.classList.toggle('is-building', building)
    playBtn.querySelector('span').textContent = paused ? 'Reprendre' : 'Pause'
    playBtn.setAttribute('aria-pressed', String(paused))
    autoBtn.setAttribute('aria-pressed', String(auto))
    speedBtn.querySelector('span').textContent = `×${speed}`
    soundBtn.setAttribute('aria-pressed', String(sound.enabled))
  }
  const actions = {
    play: () => {
      if (!root.classList.contains('building')) return run()
      paused = !paused
      updateButtons()
    },
    auto: () => {
      auto = !auto
      updateButtons()
    },
    speed: (value = (speed % 3) + 1) => {
      speed = value
      updateButtons()
    },
    sound: () => {
      sound.toggle()
      updateButtons()
    },
    replay: () => run(),
    skip: () => finish(),
  }
  hud.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', () => actions[b.dataset.action]()))
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select')) return
    const building = root.classList.contains('building')
    const onControl = e.target.closest('button, a')
    if (e.key === ' ' && building && !onControl) {
      e.preventDefault()
      actions.play()
    } else if (e.key === 'Escape' && building) actions.skip()
    else if (e.key === 'r' || e.key === 'R') actions.replay()
    else if (e.key === 'a' || e.key === 'A') actions.auto()
    else if (e.key === 'm' || e.key === 'M') actions.sound()
    else if (['1', '2', '3'].includes(e.key)) actions.speed(Number(e.key))
  })
  // Le visiteur qui fait défiler lui-même reprend la main sur le défilement.
  const takeOver = () => {
    if (root.classList.contains('building') && auto) {
      auto = false
      updateButtons()
    }
  }
  addEventListener('wheel', takeOver, { passive: true })
  addEventListener('touchmove', takeOver, { passive: true })

  // Une seule fois par visite, et jamais si le visiteur demande moins d'animations.
  let seen = false
  try {
    seen = sessionStorage.getItem('construction-vue') === '1'
    sessionStorage.setItem('construction-vue', '1')
  } catch {
    /* Stockage indisponible : on joue l'ouverture. */
  }
  if (reduced || seen) {
    blocks = collect()
    finish()
  } else run()
}
