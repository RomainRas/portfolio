// Effet « texte tapé » : le contenu d'un bloc apparaît caractère par caractère, en gardant ses balises
// (gras, liens…). Le texte complet est mémorisé pour pouvoir le remettre d'un coup (passer, rejouer).

const store = new WeakMap()

/** Liste des nœuds de texte non vides d'un élément, avec leur contenu complet. */
function textNodes(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  })
  const nodes = []
  while (walker.nextNode()) nodes.push({ node: walker.currentNode, text: walker.currentNode.nodeValue })
  return nodes
}

/** Vide le texte d'un élément (sa taille est conservée par le CSS pendant la construction). */
export function blank(el) {
  if (!store.has(el)) store.set(el, textNodes(el))
  store.get(el).forEach(({ node }) => (node.nodeValue = ''))
}

/** Remet tout le texte d'un élément. */
export function restore(el) {
  store.get(el)?.forEach(({ node, text }) => (node.nodeValue = text))
}

/**
 * Tape le texte d'un élément en `duration` millisecondes au plus (les textes courts vont plus vite).
 * `onChar` est appelé à chaque groupe de caractères (pour le son). `alive()` renvoie faux quand la construction
 * a été passée ou relancée : la frappe s'arrête alors sans toucher au texte.
 */
export function type(el, duration, onChar, alive = () => true) {
  const nodes = store.get(el) || []
  const total = nodes.reduce((n, x) => n + x.text.length, 0)
  if (!total) return Promise.resolve()
  const perChar = Math.min(28, duration / total)
  const start = performance.now()
  return new Promise(resolve => {
    let shown = 0
    function frame(now) {
      if (!alive()) return resolve()
      const target = Math.min(total, Math.floor((now - start) / perChar) + 1)
      if (target > shown) {
        let left = target
        for (const n of nodes) {
          const take = Math.min(left, n.text.length)
          n.node.nodeValue = n.text.slice(0, take)
          left -= take
        }
        onChar?.()
        shown = target
      }
      if (shown < total) requestAnimationFrame(frame)
      else resolve()
    }
    requestAnimationFrame(frame)
  })
}
