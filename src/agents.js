// Les « jobs » du pipeline : des curseurs colorés et étiquetés, dessinés dans un canvas posé sur toute la fenêtre.
// Ils tournent autour du logo au démarrage, puis volent vers les blocs que le chef d'orchestre leur confie.
// Le même canvas dessine le curseur de la souris (remplacé par une flèche dessinée) et un effet à chaque clic.

export const JOBS = [
  { name: 'lint', color: '#35e0c2' },
  { name: 'test', color: '#ffb02e' },
  { name: 'build', color: '#4db8ff' },
  { name: 'a11y', color: '#a78bfa' },
  { name: 'style', color: '#ff6b5e' },
  { name: 'deploy', color: '#3dff8f' },
]

// Flèche de curseur classique, pointe en (0, 0), pour une hauteur de 18 px.
const ARROW = [
  [0, 0],
  [0, 16],
  [4.2, 12.2],
  [7, 18],
  [9.6, 16.9],
  [6.9, 11.2],
  [12, 11.2],
]

/** Dessine une flèche de curseur à l'échelle donnée. */
export function drawArrow(ctx, x, y, color, scale = 1) {
  ctx.beginPath()
  ARROW.forEach(([px, py], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, x + px * scale, y + py * scale))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.lineWidth = 1.2 * scale
  ctx.strokeStyle = '#0b0c0b'
  ctx.stroke()
}

export function createAgents() {
  const canvas = document.createElement('canvas')
  canvas.className = 'agents-layer'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.append(canvas)
  const ctx = canvas.getContext('2d')
  let ratio = 1
  let w = 0
  let h = 0

  const agents = JOBS.map((job, i) => ({
    ...job,
    x: innerWidth / 2,
    y: innerHeight / 2,
    vx: 0,
    vy: 0,
    tx: innerWidth / 2,
    ty: innerHeight / 2,
    angle: (i / JOBS.length) * Math.PI * 2,
    target: null, // élément suivi, ou null
    busy: false,
    visible: false,
  }))

  const fine = matchMedia('(pointer: fine)').matches
  const mouse = { x: -100, y: -100, shown: false }
  const ripples = []
  let mode = 'idle' // idle | orbit | work

  function resize() {
    ratio = Math.min(devicePixelRatio || 1, 2)
    w = innerWidth
    h = innerHeight
    canvas.width = w * ratio
    canvas.height = h * ratio
  }
  resize()
  addEventListener('resize', resize)

  if (fine) {
    document.documentElement.classList.add('custom-cursor')
    addEventListener('pointermove', e => {
      mouse.x = e.clientX
      mouse.y = e.clientY
      mouse.shown = true
      wake()
    })
    document.addEventListener('pointerleave', () => (mouse.shown = false))
    addEventListener('pointerdown', e => {
      ripples.push({ x: e.clientX, y: e.clientY, t: 0 })
      wake()
    })
  }

  function step() {
    const t = performance.now() / 1000
    agents.forEach((a, i) => {
      if (mode === 'orbit') {
        const r = Math.min(w, h) * 0.17
        a.tx = w / 2 + Math.cos(t * 1.4 + a.angle) * r
        a.ty = h / 2 + Math.sin(t * 1.4 + a.angle) * r * 0.8
      } else if (a.target) {
        const rect = a.target.getBoundingClientRect()
        // Vise un point qui « parcourt » le bloc, comme si le job y travaillait.
        a.tx = rect.left + Math.min(rect.width - 6, 18 + ((t * 120 + i * 40) % Math.max(rect.width - 30, 30)))
        a.ty = rect.top + Math.min(rect.height - 6, rect.height / 2)
      } else if (mode === 'work') {
        a.tx += Math.cos(t * 0.7 + i) * 0.6
        a.ty += Math.sin(t * 0.9 + i * 2) * 0.6
      }
      // Ressort amorti : mouvement vif mais sans rebond excessif.
      a.vx = (a.vx + (a.tx - a.x) * 0.09) * 0.72
      a.vy = (a.vy + (a.ty - a.y) * 0.09) * 0.72
      a.x += a.vx
      a.y += a.vy
    })
  }

  function draw() {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.font = '700 10px "JetBrains Mono Variable", ui-monospace, monospace'
    ctx.textBaseline = 'middle'
    for (const a of agents) {
      if (!a.visible) continue
      drawArrow(ctx, a.x, a.y, a.color, 1)
      const label = a.name
      const lw = ctx.measureText(label).width + 10
      const lx = a.x + 12
      const ly = a.y + 18
      ctx.fillStyle = a.color
      ctx.beginPath()
      ctx.roundRect(lx, ly - 8, lw, 16, 4)
      ctx.fill()
      ctx.fillStyle = '#0b0c0b'
      ctx.fillText(label, lx + 5, ly + 0.5)
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]
      r.t += 1 / 30
      if (r.t > 1) {
        ripples.splice(i, 1)
        continue
      }
      ctx.beginPath()
      ctx.arc(r.x, r.y, 6 + r.t * 22, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(61, 255, 143, ${1 - r.t})`
      ctx.lineWidth = 2
      ctx.stroke()
    }
    if (fine && mouse.shown) drawArrow(ctx, mouse.x, mouse.y, '#f2f0ea', 1.1)
  }

  // Une seule boucle d'animation, qui s'arrête d'elle-même quand plus rien ne bouge.
  let looping = false
  function wake() {
    if (looping) return
    looping = true
    requestAnimationFrame(function tick() {
      step()
      draw()
      const active = mode !== 'idle' || ripples.length > 0 || (fine && mouse.shown)
      if (active) requestAnimationFrame(tick)
      else looping = false
    })
  }

  return {
    agents,
    /** Démarrage : les jobs apparaissent au centre et tournent autour du logo. */
    orbit() {
      mode = 'orbit'
      agents.forEach(a => {
        a.visible = true
        a.x = w / 2
        a.y = h / 2
        a.target = null
      })
      wake()
    },
    /** Chantier : chaque job peut recevoir un bloc à travailler. */
    work() {
      mode = 'work'
      agents.forEach(a => {
        a.target = null
        a.tx = a.x + (Math.random() - 0.5) * w * 0.6
        a.ty = a.y + (Math.random() - 0.5) * h * 0.6
      })
      wake()
    },
    /** Envoie un job vers un élément ; renvoie le job choisi (le moins récemment utilisé). */
    send(el, jobName) {
      const a = (jobName && agents.find(x => x.name === jobName)) || agents.find(x => !x.busy) || agents[0]
      a.target = el
      a.busy = true
      return a
    },
    release(a) {
      a.busy = false
      a.target = null
    },
    /** Positions actuelles des jobs (coordonnées de la fenêtre), pour lancer les particules du final. */
    positions: () => agents.map(a => ({ x: a.x, y: a.y, color: a.color })),
    hide() {
      agents.forEach(a => {
        a.visible = false
        a.target = null
        a.busy = false
      })
      mode = 'idle'
      wake()
    },
  }
}
