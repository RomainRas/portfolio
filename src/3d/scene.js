// Une seule scène pour toute la page : chaque objet suit la place de son emplacement (.stage) dans la mise en page.
// Une unité de la scène vaut un pixel, donc la 3D s'adapte toute seule au téléphone.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createStack, PROJECTS } from './objects.js'

const FOV = 26

export async function startScene(canvas, { reduced }) {
  const small = matchMedia('(max-width: 860px)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = !small
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture
  scene.environmentIntensity = 0.5
  const camera = new THREE.PerspectiveCamera(FOV, 1, 100, 12000)

  const key = new THREE.DirectionalLight(0xfff4e0, 2.6)
  const rim = new THREE.DirectionalLight(0x3dff8f, 1.5)
  key.castShadow = !small
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 2
  key.position.set(-500, 1100, 900)
  rim.position.set(900, 150, -700)
  scene.add(key, rim)

  const loader = new THREE.TextureLoader()
  const load = async name => {
    const texture = await loader.loadAsync(`/projets/${name}.webp`)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    return texture
  }

  let vw = 0
  let vh = 0
  function resize() {
    vw = canvas.clientWidth
    vh = canvas.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.75 : 2))
    renderer.setSize(vw, vh, false)
    camera.aspect = vw / vh
    camera.position.z = vh / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    camera.updateProjectionMatrix()
    const s = key.shadow.camera
    Object.assign(s, { left: -vw / 2, right: vw / 2, top: vh, bottom: -vh, near: 10, far: 4000 })
    s.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize', resize)

  // ---------- La pile, à l'accueil puis au contact ----------
  const stack = createStack(await load('innovevents/accueil'))
  scene.add(stack.group)
  const places = [...document.querySelectorAll('[data-stage="pile"], [data-stage="pile-fin"]')]
  const steps = [...document.querySelectorAll('.step')]
  const spin = { x: 0, y: 0, vx: 0, vy: 0, held: false }
  for (const place of places) {
    place.addEventListener('pointerdown', e => {
      spin.held = true
      place.setPointerCapture(e.pointerId)
    })
    place.addEventListener('pointermove', e => {
      if (!spin.held) return
      spin.vx = e.movementX * 0.008
      spin.vy = e.pointerType === 'mouse' ? e.movementY * 0.005 : 0
      spin.x += spin.vx
      spin.y = THREE.MathUtils.clamp(spin.y + spin.vy, -0.45, 0.8)
    })
    for (const end of ['pointerup', 'pointercancel']) place.addEventListener(end, () => (spin.held = false))
  }

  // ---------- Les projets, chargés quand on s'en approche ----------
  const projects = [...document.querySelectorAll('[data-stage]')].filter(el => PROJECTS[el.dataset.stage]).map(el => ({ el }))
  const near = new IntersectionObserver(
    entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        near.unobserve(target)
        const item = projects.find(p => p.el === target)
        const { images, build } = PROJECTS[target.dataset.stage]
        Promise.all(images.map(load)).then(textures => {
          item.model = build(textures)
          scene.add(item.model.group)
        }, console.error)
      }
    },
    { rootMargin: '120% 0px' },
  )
  projects.forEach(p => near.observe(p.el))

  /** Pose un objet au centre de son emplacement, à la bonne taille. Renvoie sa position à l'écran (-1 à 1), ou null. */
  function place(model, el) {
    const r = el.getBoundingClientRect()
    const visible = r.bottom > -vh * 0.25 && r.top < vh * 1.25 && r.width > 0
    model.group.visible = visible
    if (!visible) return null
    const [w, h] = model.size
    const cy = r.top + r.height / 2
    model.group.scale.setScalar(Math.min(r.width / w, r.height / h))
    model.group.position.set(r.left + r.width / 2 - vw / 2, vh / 2 - cy, 0)
    return THREE.MathUtils.clamp(1 - (cy / vh) * 2, -1.4, 1.4)
  }

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 }
  if (!reduced) {
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return
      pointer.x = (e.clientX / vw) * 2 - 1
      pointer.y = (e.clientY / vh) * 2 - 1
    })
  }

  let last = performance.now()
  let time = 0
  let wasBusy = true
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    if (!reduced) time += dt
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 4)
    pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 4)
    if (!spin.held) {
      spin.x += spin.vx
      spin.vx *= 0.95
      spin.y *= 0.985
    }

    // Quelle étape est au milieu de l'écran ?
    const middle = vh * (small ? 0.8 : 0.5)
    const current = steps.findIndex(s => {
      const r = s.getBoundingClientRect()
      return r.top <= middle && r.bottom > middle
    })
    const started = current >= 0 || steps[0].getBoundingClientRect().top < middle
    const atEnd = places[1].getBoundingClientRect().top < vh
    place(stack, atEnd ? places[1] : places[0])
    stack.update(time, dt, { open: !atEnd && started ? 1 : 0, active: current < 0 ? -1 : Number(steps[current].dataset.layer), instant: reduced })
    stack.group.rotation.set(0.5 + pointer.sy * 0.1 + spin.y, -0.62 + Math.sin(time * 0.25) * 0.14 + pointer.sx * 0.16 + spin.x, 0)

    for (const item of projects) {
      if (!item.model) continue
      const p = place(item.model, item.el)
      if (p === null) continue
      item.model.update(time, dt, { p: reduced ? 0 : p, reduced })
      item.model.group.rotation.set(pointer.sy * 0.12, pointer.sx * 0.22, 0)
    }
    // Rien à l'écran (section Parcours) : une dernière image vide, puis la carte graphique se repose.
    const busy = stack.group.visible || projects.some(p => p.model?.group.visible)
    if (busy || wasBusy) renderer.render(scene, camera)
    wasBusy = busy
  }
  renderer.setAnimationLoop(frame)
}
