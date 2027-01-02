// Les objets de la scène, dessinés par le code : la pile de cinq couches, les écrans et les téléphones.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const GREEN = 0x3dff8f
const W = 320
const D = 200

const metal = (color, roughness = 0.38, metalness = 0.75) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const light = (color, intensity = 1) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity })

function box(w, h, d, material, r = 3) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2, d / 2)), material)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

/** Rectangle aux coins arrondis, avec la capture étalée dessus (cadrée en haut, comme un vrai écran). */
function screen(w, h, r, texture) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y)
  const geometry = new THREE.ShapeGeometry(s, 8)
  const pos = geometry.attributes.position
  const uv = geometry.attributes.uv
  const image = texture.image
  const visible = Math.min(1, h / w / (image.height / image.width))
  const across = Math.min(1, w / h / (image.width / image.height))
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - x) / w
    const v = (pos.getY(i) - y) / h
    uv.setXY(i, 0.5 + (u - 0.5) * across, 1 - (1 - v) * visible)
  }
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }))
}

// ---------- La pile ----------

/** Cinq couches, de l'interface (en haut) au serveur (en bas). `height` : place prise quand la pile est fermée. */
export function createStack(texture) {
  const group = new THREE.Group()
  const layers = []
  const add = (height, build) => {
    const g = new THREE.Group()
    const update = build(g) || (() => {})
    group.add(g)
    layers.push({ g, height, update, lift: 0, up: 0 })
  }

  // Interface : un écran posé sur un cadre clair.
  add(14, g => {
    g.add(box(W, 14, D, metal(0xe9e6dc, 0.45, 0.15), 6))
    const face = screen(W - 14, D - 14, 4, texture)
    face.rotation.x = -Math.PI / 2
    face.position.y = 7.4
    g.add(face)
  })

  // API : des routes, des contrôleurs, et des requêtes qui circulent.
  add(30, g => {
    const plate = box(W, 12, D, metal(0x1d5a3a, 0.5, 0.35), 5)
    plate.position.y = -9
    g.add(plate)
    const routes = [-72, -24, 24, 72]
    const packets = []
    routes.forEach((z, i) => {
      const route = box(W - 30, 1.6, 3, metal(0xc9b98a, 0.3, 0.9), 0.8)
      route.position.set(0, -2, z)
      g.add(route)
      const chip = box(46, 13, 30, metal(0x141614, 0.45, 0.4), 2)
      chip.position.set([-70, 42, -14, 84][i], 4, z)
      g.add(chip)
      for (let k = 0; k < 2; k++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 12), light(GREEN, 1))
        p.position.z = z
        g.add(p)
        packets.push({ p, offset: k * 0.5 + i * 0.21, speed: (i % 2 ? -1 : 1) * (0.11 + i * 0.015) })
      }
    })
    return t => {
      for (const { p, offset, speed } of packets) {
        const u = (((offset + t * speed) % 1) + 1) % 1
        p.position.x = (u - 0.5) * (W - 34)
        p.position.y = 1.5
      }
    }
  })

  // Données : trois bases, comme les trois que j'utilise.
  add(72, g => {
    const plate = box(W, 12, D, metal(0x565d57, 0.42), 5)
    plate.position.y = -30
    g.add(plate)
    const rings = []
    for (let b = 0; b < 3; b++) {
      for (let k = 0; k < 3; k++) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(39, 39, 14, 56), metal(0xb9bdb4, 0.28, 0.85))
        disc.castShadow = disc.receiveShadow = true
        disc.position.set((b - 1) * 98, -15 + k * 18, 0)
        g.add(disc)
        if (k === 2) continue
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 4, 56), light(GREEN, 1))
        ring.position.set((b - 1) * 98, -6 + k * 18, 0)
        g.add(ring)
        rings.push(ring)
      }
    }
    return t => rings.forEach((r, i) => (r.material.emissiveIntensity = 0.55 + 0.45 * Math.sin(t * 1.7 + i * 1.1)))
  })

  // Tests : 31 plots, un par suite de tests. Ils s'allument quand la couche est choisie.
  add(36, g => {
    const plate = box(W, 12, D, metal(0x565d57, 0.42), 5)
    plate.position.y = -12
    g.add(plate)
    const pegs = new THREE.InstancedMesh(new THREE.CylinderGeometry(11, 11, 20, 28), metal(0xffffff, 0.45, 0), 31)
    pegs.castShadow = true
    const m = new THREE.Matrix4()
    for (let i = 0; i < 31; i++) {
      m.makeTranslation(-126 + (i % 8) * 36, 4, -66 + Math.floor(i / 8) * 44)
      pegs.setMatrixAt(i, m)
    }
    g.add(pegs)
    const off = new THREE.Color(0x3a403a)
    const on = new THREE.Color(0x1fe070)
    const c = new THREE.Color()
    let lit = 31
    return (t, dt, active) => {
      if (active && !g.userData.active) lit = 0
      g.userData.active = active
      lit = Math.min(31, lit + dt * 22)
      for (let i = 0; i < 31; i++) pegs.setColorAt(i, c.lerpColors(off, on, THREE.MathUtils.clamp(lit - i, 0, 1)))
      pegs.instanceColor.needsUpdate = true
    }
  })

  // Déploiement : le serveur, avec ses baies et ses voyants.
  add(56, g => {
    g.add(box(W, 54, D, metal(0x59615a, 0.42, 0.7), 6))
    const leds = []
    for (let i = 0; i < 4; i++) {
      const bay = box(70, 38, 6, metal(0x7b847c, 0.36, 0.8), 2)
      bay.position.set((i - 1.5) * 75, 0, D / 2)
      g.add(bay)
      for (let k = 0; k < 4; k++) {
        const slot = box(40, 2.4, 2, metal(0x0a0b0a, 0.9, 0.1), 1)
        slot.position.set((i - 1.5) * 75 + 9, 10 - k * 7, D / 2 + 3)
        g.add(slot)
      }
      const led = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 10), light(GREEN, 1))
      led.position.set((i - 1.5) * 75 - 24, 0, D / 2 + 3)
      g.add(led)
      leds.push(led)
    }
    return t => leds.forEach((l, i) => (l.material.emissiveIntensity = Math.sin(t * (2.3 + i * 0.9) + i * 2) > -0.4 ? 1 : 0.15))
  })

  let spread = 0
  let age = 0
  return {
    group,
    size: [430, 520],
    /** open : 0 fermée, 1 ouverte ; active : couche mise en avant (-1 : aucune). */
    update(t, dt, { open, active, instant }) {
      const k = instant ? 1 : 1 - Math.exp(-dt * 5)
      spread += (open - spread) * k
      age = instant ? 9 : age + dt
      group.scale.multiplyScalar(1 - spread * 0.15)
      const gap = 5 + spread * 34
      const total = layers.reduce((s, l) => s + l.height, 0) + gap * 4
      let y = total / 2
      layers.forEach((l, i) => {
        l.lift += ((i === active ? 1 : 0) - l.lift) * k
        // Les couches au-dessus de celle qu'on regarde s'écartent pour la découvrir.
        const above = active > i ? 58 : 0
        l.up += (above - l.up) * k
        y -= l.height / 2
        // À l'arrivée, les couches tombent à leur place, du serveur jusqu'à l'interface.
        const fall = (1 - Math.min(1, Math.max(0, age - (4 - i) * 0.16) / 1.1)) ** 4
        l.g.position.set(l.lift * 26, y + l.up - spread * 20 + fall * 620, l.lift * 62)
        l.g.rotation.y = fall * 1.2
        l.g.rotation.x = l.lift * (i === 0 ? 0.5 : 0.12)
        y -= l.height / 2 + gap
        l.update(t, dt, i === active)
      })
    },
  }
}

// ---------- Les projets ----------

const aluminium = metal(0xa9afab, 0.34, 0.9)
const dark = metal(0x0d0f0d, 0.55, 0.2)

/** Plaque aux coins arrondis, avec une tranche adoucie : le corps des téléphones et des écrans. */
function slab(w, h, depth, r, material) {
  const s = new THREE.Shape()
  const x = w / 2
  const y = h / 2
  s.moveTo(-x + r, -y)
  s.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0)
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2)
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI)
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5)
  const bevel = 2
  const geometry = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 10 })
  geometry.translate(0, 0, bevel - depth / 2)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

/** Écran seul, qui flotte derrière l'ordinateur. */
function monitor(w, h, texture) {
  const g = new THREE.Group()
  g.add(slab(w + 14, h + 14, 14, 11, aluminium))
  const face = screen(w, h, 5, texture)
  face.position.z = 7.4
  g.add(face)
  return g
}

/** Ordinateur portable ouvert : écran, clavier et pavé tactile. */
function laptop(w, texture) {
  const h = w * 0.6
  const deep = w * 0.62
  const g = new THREE.Group()
  const lid = new THREE.Group()
  const back = slab(w + 20, h + 20, 9, 12, aluminium)
  const bezel = slab(w + 14, h + 14, 4, 9, dark)
  const face = screen(w, h, 3, texture)
  for (const part of [back, bezel, face]) part.position.y = h / 2 + 10
  bezel.position.z = 3.6
  face.position.z = 6
  lid.add(back, bezel, face)
  lid.rotation.x = -0.2
  lid.position.z = -deep / 2
  const base = slab(w + 20, deep, 13, 12, aluminium)
  base.rotation.x = -Math.PI / 2
  base.position.y = -5
  const cols = 14
  const rows = 5
  const kw = (w * 0.86) / cols
  const kd = (deep * 0.46) / rows
  const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(kw * 0.86, 3, kd * 0.84, 2, 1.2), dark, cols * rows)
  const m = new THREE.Matrix4()
  for (let i = 0; i < cols * rows; i++) {
    m.makeTranslation(((i % cols) - (cols - 1) / 2) * kw, 2.2, -deep * 0.38 + Math.floor(i / cols) * kd)
    keys.setMatrixAt(i, m)
  }
  const pad = slab(w * 0.34, deep * 0.27, 4, 5, metal(0x8f9591, 0.28, 0.9))
  pad.rotation.x = -Math.PI / 2
  pad.position.set(0, 0.2, deep * 0.3)
  g.add(lid, base, keys, pad)
  return g
}

function phone(h, texture) {
  const w = h * 0.47
  const g = new THREE.Group()
  g.add(slab(w + 15, h + 15, 17, h * 0.085, aluminium))
  const glass = slab(w + 9, h + 9, 5, h * 0.073, dark)
  glass.position.z = 6.8
  const face = screen(w, h, h * 0.06, texture)
  face.position.z = 9.6
  g.add(glass, face)
  return g
}

/** Place des appareils : position puis rotation. `tilt` : plongée de la caméra sur l'ensemble ; `turn` : de profil. */
function compose({ size, tilt, turn }, items) {
  const group = new THREE.Group()
  const inner = new THREE.Group()
  group.add(inner)
  const parts = items.map(([object, x, y, z, rx = 0, ry = 0]) => {
    inner.add(object)
    return { object, x, y, z, rx, ry }
  })
  return {
    group,
    size,
    /** p : place du bloc à l'écran, de -1 (en bas) à 1 (en haut). Les appareils arrivent écartés et de profil, puis se posent. */
    update(t, dt, { p, reduced }) {
      const far = Math.max(0, Math.abs(p) - 0.12) * Math.sign(p)
      inner.rotation.set(tilt + far * 0.25, turn - far * 0.8, 0)
      parts.forEach(({ object, x, y, z, rx, ry }, i) => {
        const float = reduced || i === 0 ? 0 : Math.sin(t * 0.8 + i * 1.9) * 7
        const spread = 1 + Math.abs(far) * 0.12
        object.position.set(x * spread, y + float - far * i * 34, z * spread)
        object.rotation.set(rx, ry + far * i * 0.15, 0)
      })
    },
  }
}

const duo = side => ({ size: [800, 640], tilt: 0.3, turn: side * 0.46 })

export const PROJECTS = {
  innovevents: {
    images: ['innovevents/accueil', 'innovevents/tableau-de-bord', 'innovevents/mobile-evenements'],
    build: ([a, b, c]) => compose(duo(1), [[laptop(470, a), -40, -150, 20], [monitor(400, 250, b), 60, 185, -250], [phone(290, c), 225, -28, 190, -0.12, -0.3]]),
  },
  ressort: {
    images: ['ressort/chrono', 'ressort/progres', 'ressort/exercice'],
    build: ([a, b, c]) => compose({ size: [780, 560], tilt: 0.12, turn: -0.34 }, [[phone(470, a), 0, 0, 120], [phone(430, b), -235, 10, -40, 0, 0.35], [phone(430, c), 235, 10, -40, 0, -0.1]]),
  },
  'studio-dac': {
    images: ['studio-dac/accueil', 'studio-dac/projets', 'studio-dac/mobile-fiche'],
    build: ([a, b, c]) => compose(duo(1), [[laptop(470, a), -40, -150, 20], [monitor(420, 212, b), 60, 190, -250], [phone(290, c), 225, -28, 190, -0.12, -0.3]]),
  },
  'luch-vintage': {
    images: ['luch-vintage/catalogue', 'luch-vintage/accueil', 'luch-vintage/mobile-article'],
    build: ([a, b, c]) => compose(duo(-1), [[laptop(470, a), 40, -150, 20], [monitor(420, 212, b), -60, 190, -250], [phone(290, c), -225, -28, 190, -0.12, 0.3]]),
  },
}
