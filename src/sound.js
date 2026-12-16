// Petits sons de la construction (désactivés par défaut) : un tic de touche pour le texte, un « pop » quand un
// bloc est posé, un accord à la fin. Produits par le navigateur (Web Audio), sans fichier à télécharger.

let ctx = null
let enabled = false

function audio() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function beep(freq, duration, type = 'square', gain = 0.03) {
  if (!enabled) return
  const a = audio()
  const osc = a.createOscillator()
  const vol = a.createGain()
  osc.type = type
  osc.frequency.value = freq
  vol.gain.setValueAtTime(gain, a.currentTime)
  vol.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + duration)
  osc.connect(vol).connect(a.destination)
  osc.start()
  osc.stop(a.currentTime + duration)
}

export const sound = {
  get enabled() {
    return enabled
  },
  toggle() {
    enabled = !enabled
    if (enabled) audio()
    return enabled
  },
  tick: () => beep(1800 + Math.random() * 600, 0.025, 'square', 0.012),
  pop: () => beep(520, 0.09, 'triangle', 0.05),
  done: () => [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'triangle', 0.05), i * 90)),
}
