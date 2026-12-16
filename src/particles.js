// Contact : « PARLONS-EN » dessiné par des centaines de petits curseurs de couleur. À la fin de la construction, ils
// partent de la position des jobs et viennent former le mot. Ensuite, ils s'écartent autour de la souris (ou du doigt)
// puis reviennent à leur place. L'animation ne tourne que lorsque la section est à l'écran.

import { drawArrow, JOBS } from './agents.js'

const COLORS = JOBS.map(j => j.color).concat('#3dff8f', '#3dff8f')
const RADIUS = 80 // rayon d'influence de la souris, en pixels CSS

export function initParticles(canvas, word) {
  const ctx = canvas.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let points = []
  let pointer = { x: -1e4, y: -1e4 }
  let inView = false
  let frameId = 0
  let ratio = 1
  let scale = 0.42

  /** Calcule les positions des particules en échantillonnant le mot dessiné dans un canvas caché. */
  async function layout() {
    await document.fonts.ready
    ratio = Math.min(devicePixelRatio || 1, 2)
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    canvas.width = w * ratio
    canvas.height = h * ratio
    const off = document.createElement('canvas')
    off.width = w
    off.height = h
    const o = off.getContext('2d', { willReadFrequently: true })
    let size = Math.min(h * 0.8, (w / word.length) * 2.3)
    const font = s => `900 ${s}px 'Archivo Variable', Impact, sans-serif`
    o.font = font(size)
    while (o.measureText(word).width > w * 0.95 && size > 20) o.font = font((size -= 4))
    o.fillStyle = '#fff'
    o.textAlign = 'center'
    o.textBaseline = 'middle'
    o.fillText(word, w / 2, h / 2)
    const data = o.getImageData(0, 0, w, h).data
    const step = w < 600 ? 5 : 8
    scale = w < 600 ? 0.3 : 0.46
    const previous = points
    points = []
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (data[(y * w + x) * 4 + 3] > 128) {
          points.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, c: COLORS[(Math.random() * COLORS.length) | 0] })
        }
      }
    }
    if (previous.hidden) points.hidden = true
    draw()
  }

  function draw() {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (points.hidden) return
    for (const p of points) drawArrow(ctx, p.x, p.y, p.c, scale)
  }

  /** Un pas de physique : répulsion autour du pointeur, ressort vers la position d'origine, frottement. */
  function tick() {
    let moving = false
    for (const p of points) {
      const dx = p.x - pointer.x
      const dy = p.y - pointer.y
      const d2 = dx * dx + dy * dy
      if (d2 < RADIUS * RADIUS) {
        const d = Math.sqrt(d2) || 1
        const force = (RADIUS - d) / RADIUS
        p.vx += (dx / d) * force * 4
        p.vy += (dy / d) * force * 4
      }
      p.vx = (p.vx + (p.hx - p.x) * 0.05) * 0.84
      p.vy = (p.vy + (p.hy - p.y) * 0.05) * 0.84
      p.x += p.vx
      p.y += p.vy
      if (Math.abs(p.vx) + Math.abs(p.vy) > 0.05) moving = true
    }
    draw()
    // La boucle continue tant que la section est visible et que des particules bougent ou que la souris est dessus.
    frameId = inView && (moving || pointer.x > -1e3) ? requestAnimationFrame(tick) : 0
  }
  const start = () => {
    if (!frameId && !reduced) frameId = requestAnimationFrame(tick)
  }

  canvas.parentElement.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect()
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top }
    start()
  })
  canvas.parentElement.addEventListener('pointerleave', () => {
    pointer = { x: -1e4, y: -1e4 }
    start()
  })
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    if (inView) start()
  }).observe(canvas)

  let resizeTimer
  addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(layout, 200)
  })
  const ready = layout()

  return {
    /** Cache le mot (pendant la construction). */
    hide() {
      points.hidden = true
      draw()
    },
    /** Affiche le mot à sa place, sans animation. */
    show() {
      ready.then(() => {
        if (!points.hidden) return
        points.hidden = false
        points.forEach(p => Object.assign(p, { x: p.hx, y: p.hy, vx: 0, vy: 0 }))
        draw()
      })
    },
    /** Les particules partent des positions données (coordonnées de la fenêtre) et viennent former le mot. */
    assemble(sources) {
      ready.then(() => {
        const r = canvas.getBoundingClientRect()
        points.hidden = false
        points.forEach((p, i) => {
          const s = sources[i % sources.length] || { x: r.width / 2, y: r.height / 2 }
          p.x = s.x - r.left + (Math.random() - 0.5) * 40
          p.y = s.y - r.top + (Math.random() - 0.5) * 40
          p.vx = (Math.random() - 0.5) * 6
          p.vy = (Math.random() - 0.5) * 6
        })
        inView = true
        start()
      })
    },
  }
}
