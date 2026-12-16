// Contact : un mot géant dessiné en petites particules de couleur, qui s'écartent autour de la souris (ou du doigt)
// puis reviennent à leur place. L'animation ne tourne que lorsque la section est à l'écran.

const COLORS = ['#3dff8f', '#3dff8f', '#3dff8f', '#35e0c2', '#4db8ff', '#a78bfa', '#ffb02e', '#ff6b5e']
const RADIUS = 80 // rayon d'influence de la souris, en pixels CSS
const SIZE = 3 // côté d'une particule

export function initParticles(canvas, word) {
  const ctx = canvas.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let points = []
  let pointer = { x: -1e4, y: -1e4 }
  let running = false
  let frameId = 0
  let ratio = 1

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
    const o = off.getContext('2d')
    let size = Math.min(h * 0.75, (w / word.length) * 2.2)
    o.font = `900 ${size}px 'Archivo Variable', Impact, sans-serif`
    o.fontStretch = 'ultra-condensed'
    // Réduit la taille jusqu'à ce que le mot tienne dans la largeur.
    while (o.measureText(word).width > w * 0.94 && size > 20) {
      size -= 4
      o.font = `900 ${size}px 'Archivo Variable', Impact, sans-serif`
    }
    o.fillStyle = '#fff'
    o.textAlign = 'center'
    o.textBaseline = 'middle'
    o.fillText(word, w / 2, h / 2)
    const data = o.getImageData(0, 0, w, h).data
    const step = w < 600 ? 5 : 7
    points = []
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (data[(y * w + x) * 4 + 3] > 128) {
          points.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, c: COLORS[(Math.random() * COLORS.length) | 0] })
        }
      }
    }
    draw()
  }

  function draw() {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (const p of points) {
      ctx.fillStyle = p.c
      ctx.fillRect(p.x, p.y, SIZE, SIZE)
    }
  }

  /** Un pas de physique : répulsion autour du pointeur, ressort vers la position d'origine, frottement. */
  function tick() {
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
      p.vx += (p.hx - p.x) * 0.06
      p.vy += (p.hy - p.y) * 0.06
      p.vx *= 0.82
      p.vy *= 0.82
      p.x += p.vx
      p.y += p.vy
    }
    draw()
    frameId = running ? requestAnimationFrame(tick) : 0
  }

  function move(e) {
    const r = canvas.getBoundingClientRect()
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const leave = () => (pointer = { x: -1e4, y: -1e4 })

  if (!reduced) {
    canvas.parentElement.addEventListener('pointermove', move)
    canvas.parentElement.addEventListener('pointerleave', leave)
    new IntersectionObserver(([entry]) => {
      running = entry.isIntersecting
      if (running && !frameId) frameId = requestAnimationFrame(tick)
    }).observe(canvas)
  }
  let resizeTimer
  addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(layout, 200)
  })
  layout()
}
