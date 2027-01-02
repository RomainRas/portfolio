/* La visite : deux moitiés, le serveur et l'interface, se rejoignent puis s'ouvrent sur une pièce par projet.
   Moteur d'après « Two halves, nine rooms » d'Aayush Kumar, licence MIT (voir /LICENCE-visite.txt) :
   https://github.com/itsAayush2004/portfolio. Contenus, couleurs, bâtiment et décors : Romain Rascle. */
import '../polices.css'
import './modele.css'
import './visite.css'
import * as BASE from 'three'
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
const THREE = { ...BASE, CSS3DRenderer, CSS3DObject };
(function () {
'use strict';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const body = document.body;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PHI = 1.618;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const store = {
  get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v){ try { localStorage.setItem(k, v); } catch (e) {} },
  del(k){ try { localStorage.removeItem(k); } catch (e) {} }
};

/* ══ the palette, shared by the posters, the canvas and the rooms ═ */
const HEX = { black: '#0E1220', paper: '#F3F1EC', bleu: '#2B4BFF', grey: '#8C8A85' };
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
/* ══ the engineer half speaks in a terminal ═══════════════
   Each project is a shell window: a prompt, a command, and its number
   or word drawn as a 5 × 7 bitmap of 1s, green on black. */
const TERM = {
  innov:  { path: '~/innovevents',  cmd: 'docker compose up', word: '31/31' },
  ressort:{ path: '~/ressort',      cmd: 'npm run api',       word: 'API' },
  dac:    { path: '~/studio-dac',   cmd: 'php -S localhost',  word: 'PHP' },
  luch:   { path: '~/luch-vintage', cmd: 'mysql boutique',    word: 'SQL' }
};
/* every character on a 32 × 32 grid: lit cells print 1, the rest print a dim 0 */
const BIN = 32;
const _glyph = document.createElement('canvas'); _glyph.width = _glyph.height = BIN;
const _gctx = _glyph.getContext('2d', { willReadFrequently: true });
function glyphCells(ch){
  const g = _gctx; g.clearRect(0, 0, BIN, BIN);
  g.font = '900 100px "Archivo Variable", "Helvetica Neue", Arial, sans-serif'; if ('fontStretch' in g) g.fontStretch = 'normal';
  const m = g.measureText(ch), w = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) || 60, h = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || 72;
  const pad = 3, k = Math.min((BIN - 2 * pad) / w, (BIN - 2 * pad) / h);
  g.save(); g.translate(BIN / 2, BIN / 2); g.scale(k, k);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  g.fillText(ch, -w / 2 + (m.actualBoundingBoxLeft || 0), h / 2 - (m.actualBoundingBoxDescent || 0));
  g.restore();
  const d = g.getImageData(0, 0, BIN, BIN).data, cells = new Uint8Array(BIN * BIN);
  for (let k2 = 0; k2 < BIN * BIN; k2++) cells[k2] = d[k2 * 4 + 3] > 110 ? 1 : 0;
  return cells;
}
/* resolve 0..1: 0 is pure binary, 1 is the smooth glyph the binary was sampled from */
function drawBinary(cv, word, cell, resolve){
  cell = cell || 12; const r = clamp(resolve || 0, 0, 1);
  const chars = Array.from(word), cols = chars.length * BIN;
  cv.width = cols * cell; cv.height = BIN * cell;
  const g = cv.getContext('2d'), grids = chars.map(glyphCells);
  g.clearRect(0, 0, cv.width, cv.height);
  g.globalAlpha = 1 - r * .92;
  g.font = '800 ' + Math.round(cell * .95) + 'px "JetBrains Mono Variable", ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  /* lit cells get a soft tile behind their 1, so the character reads at a glance */
  g.fillStyle = 'rgba(255,210,63,.2)';
  grids.forEach((cells, n) => { for (let y = 0; y < BIN; y++) for (let x = 0; x < BIN; x++) if (cells[y * BIN + x]) g.fillRect((n * BIN + x) * cell + .5, y * cell + .5, cell - 1, cell - 1); });
  for (let pass = 0; pass < 2; pass++){
    g.fillStyle = pass ? '#FFE07A' : 'rgba(255,210,63,.09)';
    if (pass){ g.shadowColor = 'rgba(255,210,63,.55)'; g.shadowBlur = cell * .5; }
    grids.forEach((cells, n) => { for (let y = 0; y < BIN; y++) for (let x = 0; x < BIN; x++){
      const on = cells[y * BIN + x]; if ((on === 1) !== !!pass) continue;
      g.fillText(on ? '1' : '0', (n * BIN + x + .5) * cell, (y + .5) * cell);
    } });
  }
  g.shadowBlur = 0; g.globalAlpha = 1;
  if (r > 0){
    /* the same glyph, drawn as a smooth curve over the cells it was sampled into */
    g.globalAlpha = r; g.fillStyle = '#FFE07A'; g.shadowColor = 'rgba(255,210,63,.6)'; g.shadowBlur = cell * 1.2;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    chars.forEach((ch, n) => {
      g.font = '900 100px "Archivo Variable", "Helvetica Neue", Arial, sans-serif'; if ('fontStretch' in g) g.fontStretch = 'normal';
      const m = g.measureText(ch), w = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) || 60, h = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || 72;
      const k = Math.min((BIN - 6) / w, (BIN - 6) / h) * cell;
      g.save(); g.translate((n * BIN + BIN / 2) * cell, BIN / 2 * cell); g.scale(k, k);
      g.fillText(ch, -w / 2 + (m.actualBoundingBoxLeft || 0), h / 2 - (m.actualBoundingBoxDescent || 0));
      g.restore();
    });
    g.shadowBlur = 0; g.globalAlpha = 1;
  }
}
function drawAllBinary(){ $$('canvas.term-bin').forEach(cv => drawBinary(cv, cv.dataset.word, 12)); }
function termHTML(key){
  const t = TERM[key];
  return '<div class="term"><div class="term-bar"><i></i><i></i><i></i><span>' + esc(t.path) + ' — zsh</span></div>' +
    '<p class="term-line"><b>romain@serveur</b>:<em>' + esc(t.path) + '</em>$ ' + esc(t.cmd) + '</p>' +
    '<canvas class="term-bin term-bits" data-word="' + esc(t.word) + '" role="img" aria-label="' + esc(t.word) + ' en binaire"></canvas>' +
    '<p class="term-line"><b>romain@serveur</b>:<em>' + esc(t.path) + '</em>$ <span class="caret"></span></p></div>';
}
$$('.lc-art[data-art]').forEach(f => { f.innerHTML = termHTML(f.dataset.art); });
drawAllBinary();
if (document.fonts && document.fonts.load) Promise.all(['900 100px "Archivo Variable"', '800 20px "JetBrains Mono Variable"'].map(f => document.fonts.load(f))).then(drawAllBinary, () => {});
/* a quiet field of 0s and 1s behind the engineer half */
(function(){
  const lane = $('#laneL'); if (!lane) return;
  let bits = ''; for (let k = 0; k < 3400; k++) bits += Math.random() > .5 ? '1' : '0';
  const f = document.createElement('div'); f.className = 'bin-field'; f.setAttribute('aria-hidden', 'true'); f.textContent = bits;
  lane.prepend(f);
})();

/* letters that rise out of a mask in the intro */
function splitChars(el){
  const t = el.textContent; el.setAttribute('aria-label', t);
  el.innerHTML = Array.from(t).map((c, k) => c === ' ' ? ' ' : '<span class="ch" aria-hidden="true">' + esc(c) + '</span>').join('');
  $$('.ch', el).forEach((c, k) => c.style.setProperty('--i', k));
}
$$('.lane-h b, .seam-name span').forEach(splitChars);
$$('.lane').forEach(l => $$('.lc', l).forEach((c, k) => c.style.setProperty('--k', k)));

/* ══ the stations, read from the codex ═══════════════════════ */
const STATIONS = $$('#codex .st').map((a, i) => ({
  i, id: a.dataset.id, side: a.dataset.side, title: a.dataset.title,
  blurb: a.dataset.blurb, chips: (a.dataset.chips || '').split('|').filter(Boolean).slice(0, 2), el: a
}));
const N = STATIONS.length;
/* chaque pièce a ses murs, ses portes et sa lumière, tirés des couleurs du projet */
const THEME = {
  both:    { label: 'Le hall', mur: 0xF3F1EC, lum: [0xFFF4E6, 0xFFFFFF, 0xCFCBC4, .44] },
  innov:   { label: 'Application web', mot: 'INNOV’EVENTS', mur: 0xD9291C, motif: 'points', encre: '#FFF3D6', porte: ['jaune', 0x0E1220, '#0E1220', '#FFC61A'], plinthe: 'ink', pot: 'jaune', lampe: 'jaune', lum: [0xFFE9D2, 0xFFEDE4, 0xD9291C, .46], cadres: ['bord', 'tel', 'client', 'fiche'] },
  ressort: { label: 'Application mobile', mot: 'RESSORT', mur: 0x1B1710, motif: 'grille', encre: '#E7C37A', porte: ['ink', 0xE7C37A, '#E7C37A', '#1B1710'], plinthe: 'ink', pot: 'ink', lampe: 'sand', sol: 0x3A3227, lum: [0xFFE3B0, 0xFFF0D2, 0x1B1710, .42], cadres: ['calendrier', 'seance', 'rapport', 'seance'] },
  dac:     { label: 'Site client', mot: 'STUDIO DAC', mur: 0xD8CBB6, motif: 'enduit', encre: '#4A4034', porte: ['cream', 0x8A7A63, '#4A4034', '#F3ECE0'], plinthe: 'cream', pot: 'conc', lampe: 'cream', lum: [0xFFF0DC, 0xFFFFFF, 0xC9B99F, .46], cadres: ['dacProjets', 'dacFiche', 'dacBlocs', 'dacFiche'] },
  luch:    { label: 'Boutique en ligne', mot: 'LUCH VINTAGE', mur: 0x0F5B41, motif: 'rayures', encre: '#F7D9DF', porte: ['rose', 0x0F5B41, '#0F5B41', '#F7D9DF'], plinthe: 'rose', pot: 'rose', lampe: 'rose', lum: [0xFFE8EC, 0xFFF6F2, 0x0F5B41, .46], cadres: ['luchCatalogue', 'luchTel2', 'luchArticle', 'luchTel2'] },
  contact: { label: 'La sortie', mot: 'ON EN PARLE ?', mur: 0xF3F1EC, encre: '#2B4BFF', porte: ['accent', 0xF3F1EC, '#0E1220', '#F3F1EC'], plinthe: 'accent', pot: 'ink', lampe: 'cream', lum: [0xFFF4E6, 0xFFFFFF, 0xCFCBC4, .44], cadres: [] }
};
const SIDE_LABEL = {}; Object.keys(THEME).forEach(k => { SIDE_LABEL[k] = THEME[k].label; });
const HALL = { id: 'hall', side: 'both', title: 'Quatre projets',
  blurb: 'Chaque projet a sa pièce. Poussez la première porte.', chips: [] };

/* ══ the scroll timeline, in viewport-heights × 100 ═════════ */
const ACT1 = 520, MERGE = 260, STEP = 110;
const HALL_AT = ACT1 + MERGE;
const TOTAL = HALL_AT + N * STEP;
const posOf = i => i < 0 ? HALL_AT : HALL_AT + (i + 1) * STEP;     // -1 is the hall
const KEYS = [0, HALL_AT].concat(STATIONS.map(s => posOf(s.i)));

const found = new Set((store.get('visite-found') || '').split(',').filter(Boolean));

/* ══ shared UI: overlays, copy, games, simple view ══════════ */
let openLayer = null;
function openOverlay(el){ closeOverlay(); el.hidden = false; openLayer = el; const f = $('[data-close]', el); if (f) f.focus({ preventScroll: true }); }
function closeOverlay(){
  if (!openLayer) return;
  openLayer.hidden = true; openLayer = null;
}
function copyText(text, btn){
  const done = () => { if (btn){ const was = btn.textContent; btn.textContent = 'Copié'; setTimeout(() => btn.textContent = was, 1400); } toast('Copié', esc(text)); };
  const fallback = () => {
    const span = btn && btn.previousElementSibling;
    if (span){ const r = document.createRange(); r.selectNodeContents(span); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    toast('Copier', 'Sélectionnez et copiez <b>' + esc(text) + '</b>');
  };
  try { navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-copy],[data-close],[data-simple],[data-room],[data-inspect]');
  if (!t) return;
  if (t.dataset.copy){ e.preventDefault(); copyText(t.dataset.copy, t); }
  else if (t.hasAttribute('data-close')) closeOverlay();
  else if (t.hasAttribute('data-simple')){ e.preventDefault(); goSimple(); }
  else if (t.hasAttribute('data-room')){ store.del('visite-view'); location.hash = ''; location.reload(); }
  else if (t.hasAttribute('data-inspect')) inspect(t.dataset.inspect);
});
$$('.menu,.dossier').forEach(el => el.addEventListener('click', e => { if (e.target === el) closeOverlay(); }));

function toast(tag, html){
  const box = $('#toasts'); if (!box) return;
  const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = '<i>' + tag + '</i><span>' + html + '</span>';
  box.appendChild(t); setTimeout(() => t.remove(), 3500);
  while (box.children.length > 1) box.firstChild.remove();
}

/* ══ the simple view ═════════════════════════════════════════ */
let running = false;
function goSimple(){
  store.set('visite-view', 'simple');
  running = false;
  closeOverlay();
  const lanesBox = $('#lanes');
  [$('#laneL'), $('#laneR')].forEach(l => { l.removeAttribute('style'); l.classList.remove('wide', 'thin'); $('.strip', l).removeAttribute('style'); lanesBox.appendChild(l); });
  body.classList.remove('three', 'booting', 'room', 'act1', 'merge');
  body.classList.add('simple');
  scrollTo(0, 0);
}
function hasWebGL(){
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); }
  catch (e) { return false; }
}
if (store.get('visite-view') === 'simple' || !hasWebGL()){ goSimple(); return; }

/* ════════════════════════════════════════════════════════════
   THE 3D VERSION
   ════════════════════════════════════════════════════════════ */
body.classList.add('three', 'act1');
const MOBILE = innerWidth < 760 || (matchMedia('(pointer: coarse)').matches && innerWidth < 1000);
const LOW = MOBILE || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
body.classList.toggle('low', LOW);
/* a still film grain, made once */
(function grain(){
  const c = document.createElement('canvas'); c.width = c.height = 180; const g = c.getContext('2d'), d = g.createImageData(180, 180);
  for (let k = 0; k < d.data.length; k += 4){ const v = Math.random() * 255; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255; }
  g.putImageData(d, 0, 0); $('#grain').style.backgroundImage = 'url(' + c.toDataURL() + ')';
})();

/* ── the loader lifts away by itself once everything is built ── */
const gateFill = $('#gateFill');
let loadedN = 0, loadTotal = 1;
/* the inline starter counted while the scripts downloaded; carry on from where it got to */
let gateShown = 0, gateWant = gateShown;
function progress(){
  gateWant = Math.max(gateWant, Math.round(100 * loadedN / loadTotal));
}
let gateDrawn = -1;
(function count(){
  if (!body.classList.contains('booting')) return;
  gateShown += (gateWant - gateShown) * .1;
  const n = Math.min(100, Math.round(gateShown));
  if (n !== gateDrawn){ gateDrawn = n; gateFill.style.transform = 'scaleX(' + (n / 100).toFixed(3) + ')'; }
  requestAnimationFrame(count);
})();
/* « Bonjour » dans plusieurs langues pendant le chargement ; un clic ou une touche passe la suite */
const MOTS = ['Bonjour', 'Hello', 'Hola', 'Ciao', 'こんにちは', 'Olá', 'مرحبا', 'Hallo', '안녕하세요', 'Salut'];
const bonjour = (async () => {
  if (REDUCED) return;
  const mot = $('#gate .g-word'), attendre = ms => new Promise(r => setTimeout(r, ms));
  let passe = false; ['pointerdown', 'keydown'].forEach(e => addEventListener(e, () => { passe = true; }, { once: true }));
  await attendre(750);
  for (const m of MOTS.slice(1)){ if (passe) break; mot.textContent = m; await attendre(165); }
})();
/* the loader fades away into the two halves */
function start(){
  const g = $('#gate');
  body.classList.remove('booting'); body.classList.add('intro');
  if (g) setTimeout(() => { g.hidden = true; }, REDUCED ? 0 : 1300);
}

/* ── three ── */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, alpha: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LOW ? 1.25 : 1.5));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = !LOW;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const css = new THREE.CSS3DRenderer();
$('#css3d').appendChild(css.domElement);

const scene = new THREE.Scene();
const FOV = 50;
const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.1, 260);

const C = { black: 0x0E1220, black2: 0x1A2036, paper: 0xF3F1EC, paper2: 0xDEDBD4, bleu: 0x2B4BFF, steel: 0x6E6D6A, oak: 0xC9A27A };
const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
const MATS = new Map();
function mat(hex, o){
  if (!o && MATS.has(hex)) return MATS.get(hex);
  const M = LOW ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const m = new M(Object.assign({ color: lin(hex) }, LOW ? {} : { roughness: .8, metalness: 0 }, o || {}));
  if (!o) MATS.set(hex, m);
  return m;
}
const flat = (hex, o) => new THREE.MeshBasicMaterial(Object.assign({ color: lin(hex) }, o || {}));
/* anything laid flat on another surface is pulled forward in depth, so it never fights it */
const decal = (map, o) => new THREE.MeshBasicMaterial(Object.assign({ map, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, o || {}));
const toM = m => typeof m === 'number' ? mat(m) : m;

const GEO = new Map();
function boxGeo(w, h, d){
  const k = 'b' + w.toFixed(3) + ',' + h.toFixed(3) + ',' + d.toFixed(3);
  if (!GEO.has(k)) GEO.set(k, new THREE.BoxGeometry(w, h, d));
  return GEO.get(k);
}
/* a box with softened edges: a rounded plan, bevelled top and bottom */
function rgeo(w, h, d, r){
  r = Math.min(r, w / 2 - .002, d / 2 - .002, h / 2 - .002);
  const k = 'r' + [w, h, d, r].map(v => v.toFixed(3)).join(',');
  if (GEO.has(k)) return GEO.get(k);
  const W = w - 2 * r, Dd = d - 2 * r, c = Math.min(r, W / 2, Dd / 2) * .9, s = new THREE.Shape();
  s.moveTo(-W / 2 + c, -Dd / 2); s.lineTo(W / 2 - c, -Dd / 2); s.quadraticCurveTo(W / 2, -Dd / 2, W / 2, -Dd / 2 + c);
  s.lineTo(W / 2, Dd / 2 - c); s.quadraticCurveTo(W / 2, Dd / 2, W / 2 - c, Dd / 2); s.lineTo(-W / 2 + c, Dd / 2);
  s.quadraticCurveTo(-W / 2, Dd / 2, -W / 2, Dd / 2 - c); s.lineTo(-W / 2, -Dd / 2 + c); s.quadraticCurveTo(-W / 2, -Dd / 2, -W / 2 + c, -Dd / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, h - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: LOW ? 1 : 3, curveSegments: LOW ? 2 : 5 });
  g.rotateX(-Math.PI / 2); g.translate(0, r, 0); g.computeVertexNormals();
  GEO.set(k, g); return g;
}
function mesh(par, g, m, x, y, z, o){
  o = o || {};
  const me = new THREE.Mesh(g, toM(m)); me.position.set(x, y, z);
  if (o.ry) me.rotation.y = o.ry; if (o.rx) me.rotation.x = o.rx; if (o.rz) me.rotation.z = o.rz;
  me.castShadow = !o.noShadow; me.receiveShadow = true; par.add(me); return me;
}
/* B: sharp box, R: rounded box; both with their bottom at y */
const B = (par, w, h, d, m, x, y, z, o) => mesh(par, boxGeo(w, h, d), m, x, y + h / 2, z, o);
const R = (par, w, h, d, m, x, y, z, o) => mesh(par, rgeo(w, h, d, (o && o.r) || .035), m, x, y, z, o);
function CYL(par, rt, rb, h, seg, m, x, y, z, o){ return mesh(par, new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y + h / 2, z, o); }
/* turned shapes: plinths, lamps, cups. pts are [radius, height] pairs */
function LATHE(par, pts, m, x, y, z, seg){ return mesh(par, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg || (LOW ? 20 : 40)), m, x, y, z); }
function plane(par, w, h, m, x, y, z, ry){
  const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  me.position.set(x, y, z); me.rotation.y = ry || 0; par.add(me); return me;
}

/* ── canvas: the same posters, for the walls ── */
function makeCanvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function texFrom(c){ const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = LOW ? 2 : 8; return t; }
function posterFont(g, px){
  g.font = '900 ' + px + 'px "Archivo Variable", "Helvetica Neue", Arial, sans-serif';
  if ('fontStretch' in g) g.fontStretch = 'extra-condensed';
}
function fitText(g, text, width, maxPx){
  posterFont(g, 100); const w = g.measureText(text).width || 1;
  const px = Math.min(maxPx, 100 * width / w); posterFont(g, px); return px;
}
/* ── images: game covers, the channel avatar ── */
const loader = new THREE.TextureLoader();
const IMG = {};
const IE = '/projets/innovevents/';
const SOURCES = { site: IE + 'accueil.webp', bord: IE + 'tableau-de-bord.webp', devis: IE + 'preparation-devis.webp', client: IE + 'espace-client.webp', tel: IE + 'mobile-evenements.webp', fiche: IE + 'mobile-fiche-client.webp' };
const P1 = Object.keys(SOURCES);
const ailleurs = (dossier, o) => Object.keys(o).forEach(k => { SOURCES[k] = '/projets/' + dossier + '/' + o[k] + '.webp'; });
ailleurs('ressort', { chrono: 'chrono', progres: 'progres', exercice: 'exercice', seance: 'seance-du-jour', calendrier: 'calendrier', rapport: 'rapport' });
ailleurs('studio-dac', { dacAccueil: 'accueil', dacProjets: 'projets', dacBlocs: 'admin-blocs', dacTel: 'mobile-projets', dacFiche: 'mobile-fiche' });
ailleurs('luch-vintage', { luchAccueil: 'accueil', luchCatalogue: 'catalogue', luchArticle: 'article', luchPanier: 'panier', luchTel: 'mobile-catalogue', luchTel2: 'mobile-article' });
const ASSETS = Object.keys(SOURCES), ATTENTE = {};
loadTotal = P1.length + 2;
function loadAll(){
  const charge = k => new Promise(res => loader.load(SOURCES[k], t => { IMG[k] = t.image; (ATTENTE[k] || []).forEach(f => f()); res(); }, undefined, res));
  const jobs = P1.map(k => charge(k).then(() => { loadedN++; progress(); }));
  Promise.all(jobs).then(() => ASSETS.forEach(k => { if (!P1.includes(k)) charge(k); }));
  const fonts = (document.fonts && document.fonts.load
    ? Promise.all(['900 100px "Archivo Variable"', '500 20px "Geist Variable"', '500 20px "Geist Mono Variable"', '800 20px "JetBrains Mono Variable"', '400 20px "JetBrains Mono Variable"'].map(f => document.fonts.load(f))).catch(() => {})
    : Promise.resolve()).then(() => { loadedN++; progress(); });
  return Promise.race([Promise.all(jobs.concat([fonts])), new Promise(res => setTimeout(res, 9000))]);
}

/* ══ the building ═══════════════════════════════════════════
   An entrance hall across the front, then two columns of rooms,
   four deep, and a last room across the back. The camera snakes
   through them: hall → L0 → R0 → R1 → L1 → L2 → R2 → R3 → L3 → back. */
const CELL = 12.5, WT = .26, RH = 7.6, HALL_D = 8, DW = 3.2, DH = 4.6;
const HALF = CELL, XL = -CELL / 2, XR = CELL / 2;
const rowZ = r => -HALL_D - CELL / 2 - r * CELL;
const RANGS = 2, LAST = 2 * RANGS;
const Z_BACK = -HALL_D - (RANGS + 1) * CELL;
const world = new THREE.Group(); scene.add(world);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
/* the door into each room, in station order */
const DOORS = [
  { x: XL, z: -HALL_D, a: 'x' }, { x: 0, z: rowZ(0), a: 'z' }, { x: XR, z: -HALL_D - CELL, a: 'x' },
  { x: 0, z: rowZ(1), a: 'z' }, { x: XL, z: -HALL_D - 2 * CELL, a: 'x' }
];
const ROOMS = [[XL, 0], [XR, 0], [XR, 1], [XL, 1], [0, 2]].map((c, i) => {
  const cx = c[0], cz = rowZ(c[1]), d = DOORS[i], w = i === LAST ? 2 * CELL : CELL;
  const nin = d.a === 'x' ? V3(0, 0, Math.sign(cz - d.z)) : V3(Math.sign(cx - d.x), 0, 0);
  /* the far wall, opposite the door, holds the room's piece */
  const n = nin.clone().negate();
  const f = d.a === 'x' ? V3(cx, 0, cz + nin.z * (CELL / 2 - WT / 2)) : V3(cx + nin.x * (CELL / 2 - WT / 2), 0, cz);
  return { cx, cz, w, side: STATIONS[i].side, door: d, nin, n, f, ry: Math.atan2(n.x, n.z) };
});
const wallColor = s => THEME[s].mur;
function sideAt(x, z){
  if (x < -HALF || x > HALF || z > 0 || z < Z_BACK) return null;
  if (z > -HALL_D) return 'hall';
  const r = Math.floor((-HALL_D - z) / CELL);
  if (r >= RANGS) return 'contact';
  const k = ROOMS.findIndex((R0, i) => i < LAST && Math.abs(R0.cz - rowZ(r)) < .1 && Math.sign(R0.cx) === Math.sign(x));
  return k >= 0 ? ROOMS[k].side : 'both';
}
/* le motif de chaque mur, peint sur un petit carreau qui se répète */
const MURS = {};
function murTex(s){
  if (MURS[s]) return MURS[s];
  const th = THEME[s], [c, g] = makeCanvas(256, 256), hex = '#' + th.mur.toString(16).padStart(6, '0');
  g.fillStyle = hex; g.fillRect(0, 0, 256, 256);
  if (th.motif === 'points'){ g.fillStyle = 'rgba(90,8,4,.2)'; for (let y = 0; y < 256; y += 16) for (let x = 0; x < 256; x += 16){ g.beginPath(); g.arc(x + (y / 16 % 2 ? 8 : 0), y, 2.8, 0, Math.PI * 2); g.fill(); } }
  if (th.motif === 'grille'){ g.strokeStyle = 'rgba(231,195,122,.13)'; g.lineWidth = 2; for (let k = 0; k <= 256; k += 64){ g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); } }
  if (th.motif === 'rayures'){ g.fillStyle = 'rgba(255,255,255,.05)'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 32, 256); }
  if (th.motif === 'enduit'){ for (let k = 0; k < 1500; k++){ const v = Math.sin(k * 12.9898) * 43758.5453, r = v - Math.floor(v); g.fillStyle = r > .5 ? 'rgba(90,70,40,.05)' : 'rgba(255,255,255,.09)'; g.fillRect((k * 37.3) % 256, (k * 91.7) % 256, 3 + r * 5, 2); } }
  const t = texFrom(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return (MURS[s] = t);
}
function faceMat(s, w, h){
  if (s && s !== 'hall' && THEME[s].motif){
    const t = murTex(s).clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, w / 2.2), Math.max(1, h / 2.2));
    return new THREE.MeshLambertMaterial({ map: t });
  }
  return mat(s === null || s === 'hall' ? C.paper : wallColor(s));
}

const anim = [];
let ceilMats = [], keyLight = null;
const PENDANTS = [];

/* a wall along one axis, with door gaps; each face takes its own room's colour */
function wall(axis, at, a0, a1, gaps){
  const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
  const cuts = (gaps || []).slice().sort((p, q) => p - q);
  const spans = []; let s = lo;
  cuts.forEach(g => { spans.push([s, g - DW / 2, 0, RH]); spans.push([g - DW / 2, g + DW / 2, DH, RH]); s = g + DW / 2; });
  spans.push([s, hi, 0, RH]);
  spans.forEach(sp => {
    const len = sp[1] - sp[0], h = sp[3] - sp[2], mid = (sp[0] + sp[1]) / 2; if (len < .01) return;
    let g, mats, pos;
    if (axis === 'z'){            // runs along x, at z = at
      g = boxGeo(len, h, WT); pos = V3(mid, sp[2] + h / 2, at);
      const end = mat(C.paper);
      mats = [end, end, end, end, faceMat(sideAt(mid, at + .5), len, h), faceMat(sideAt(mid, at - .5), len, h)];
    } else {                      // runs along z, at x = at
      g = boxGeo(WT, h, len); pos = V3(at, sp[2] + h / 2, mid);
      const end = mat(C.paper);
      mats = [faceMat(sideAt(at + .5, mid), len, h), faceMat(sideAt(at - .5, mid), len, h), end, end, end, end];
    }
    const me = new THREE.Mesh(g, mats); me.position.copy(pos); me.receiveShadow = true; me.castShadow = true; world.add(me);
  });
}
let HALLWORD = null;
function buildShell(){
  /* floor: pale concrete with a faint joint grid */
  const [fc, fg] = makeCanvas(512, 512);
  fg.fillStyle = '#E8E5DF'; fg.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 4000; k++){ const v = Math.sin(k * 12.9898) * 43758.5453; const r = v - Math.floor(v); fg.fillStyle = r > .5 ? 'rgba(0,0,0,.03)' : 'rgba(255,255,255,.05)'; fg.fillRect((k * 37.3) % 512, (k * 91.7) % 512, 2, 2); }
  fg.fillStyle = 'rgba(12,12,13,.08)'; fg.fillRect(0, 0, 512, 2); fg.fillRect(0, 0, 2, 512);
  const ft = texFrom(fc); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(2 * HALF / 3.09, -Z_BACK / 3.09);
  const floor = plane(world, 2 * HALF, -Z_BACK, mat(0xffffff, { map: ft }), 0, 0, Z_BACK / 2); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  /* the slab under it, and its red edge, for the view from above */
  B(world, 2 * HALF + .8, 1.2, -Z_BACK + .8, C.black2, 0, -1.25, Z_BACK / 2, { noShadow: true });
  B(world, 2 * HALF + .84, .1, -Z_BACK + .84, C.bleu, 0, -.2, Z_BACK / 2, { noShadow: true });
  const [gc, gg] = makeCanvas(128, 128); gg.fillStyle = HEX.black; gg.fillRect(0, 0, 128, 128); gg.fillStyle = '#242322'; gg.fillRect(63, 0, 2, 128); gg.fillRect(0, 63, 128, 2);
  const gt = texFrom(gc); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(60, 60);
  const ground = plane(world, 400, 400, new THREE.MeshBasicMaterial({ map: gt }), 0, -6, Z_BACK / 2); ground.rotation.x = -Math.PI / 2;

  /* walls: the outside, five cross walls, and the spine down the middle */
  const paliers = [0]; for (let r = 0; r <= RANGS + 1; r++) paliers.push(-HALL_D - r * CELL);
  [-HALF, HALF].forEach(x => paliers.slice(1).forEach((z, k) => wall('x', x, paliers[k], z))); wall('z', Z_BACK, -HALF - WT / 2, HALF + WT / 2);
  [0, 1, 2].forEach(r => wall('z', -HALL_D - r * CELL, -HALF, HALF, [r % 2 ? XR : XL]));
  wall('x', 0, -HALL_D, -HALL_D - RANGS * CELL, [0, 1].map(rowZ));

  /* certaines pièces ont leur propre sol */
  ROOMS.forEach(rm => {
    if (!THEME[rm.side].sol) return;
    const f = plane(world, CELL - WT, CELL - WT, new THREE.MeshLambertMaterial({ color: lin(THEME[rm.side].sol), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), rm.cx, .003, rm.cz);
    f.rotation.x = -Math.PI / 2; f.receiveShadow = true;
  });
  /* the ceiling fades out as the camera rises above the walls */
  const cm = mat(C.paper, { transparent: true }); ceilMats.push(cm);
  const ceil = plane(world, 2 * HALF, -Z_BACK, cm, 0, RH, Z_BACK / 2); ceil.rotation.x = Math.PI / 2;
  /* one pendant per room */
  const shadeM = mat(C.black, { transparent: true }), bulbM = flat(0xFFF7E8, { transparent: true });
  ceilMats.push(shadeM, bulbM);
  [{ cx: 0, cz: -HALL_D / 2 }].concat(ROOMS).forEach(rm => {
    const cord = new THREE.Mesh(boxGeo(.02, 1.4, .02), shadeM); cord.position.set(rm.cx, RH - .7, rm.cz); world.add(cord); PENDANTS.push(cord);
    const sh = new THREE.Mesh(new THREE.LatheGeometry([[0, .32], [.34, .3], [.42, 0], [.4, 0]].map(p => new THREE.Vector2(p[0], p[1])), 32), shadeM);
    sh.position.set(rm.cx, RH - 1.72, rm.cz); world.add(sh); PENDANTS.push(sh);
    const b = new THREE.Mesh(new THREE.SphereGeometry(.1, 16, 10), bulbM); b.position.set(rm.cx, RH - 1.72, rm.cz); world.add(b); PENDANTS.push(b);
  });

  /* the hall: the name of the building on its back wall */
  const [hc, hg] = makeCanvas(1600, 990);
  const lignes = ['QUATRE', 'PROJETS.'], px = Math.min(...lignes.map(l => fitText(hg, l, 1560, 520))); posterFont(hg, px);
  lignes.forEach((l, k) => { hg.fillStyle = k ? HEX.bleu : HEX.black; hg.fillText(l, 10, 480 + k * 480); });
  HALLWORD = plane(world, 6.47, 4.0, decal(texFrom(hc), { transparent: true }), 3.4, 3.9, -HALL_D + WT / 2 + .01);
}

/* ══ the pieces, in the ARTHIS flat-2D language ══════════════
   Matte colour lit by a third of itself, three tones per family
   (main · trim ×0.55 · facet ×1.18), flat-shaded facets, 8-sided
   round parts, one-segment bevels, one accent per piece, and every
   piece grounded on its own base. No outlines, no cel bands, no gloss. */
const FAM = { wood: 0xB07A4A, cream: 0xEFE6D2, conc: 0x9E9A92, ink: 0x2A2E3C, steel: 0x8D96A0, sand: 0xE2C98F, grass: 0x7DB55A, leaf: 0x4F8A3E, lamp: 0xFFE7B0,
  accent: 0x2B4BFF, rouge: 0xE3291C, jaune: 0xFFC61A, bleu: 0x1F3FC4, rose: 0xF2B8C4,
  or: 0xE0AE5A, nuit: 0x342B20, pierre: 0xCDBB9E, tuile: 0x95503A, olive: 0x8C9A6B, eau: 0x6FB0B8, vert: 0x17704F, camel: 0xC08A55, rouille: 0xA9472F, jean: 0x4A6A94, moutarde: 0xD9A02E };
const F2M = new Map();
function fm(fam, tone){
  const key = fam + (tone || 'm');
  if (F2M.has(key)) return F2M.get(key);
  const c = new THREE.Color(FAM[fam]);
  if (tone === 't') c.multiplyScalar(.55);
  if (tone === 'f'){ c.multiplyScalar(1.18); c.r = Math.min(1, c.r + .04); c.g = Math.min(1, c.g + .04); c.b = Math.min(1, c.b + .04); }
  const L = c.convertSRGBToLinear();
  const m = LOW ? new THREE.MeshLambertMaterial({ color: L, emissive: L.clone().multiplyScalar(.32) })
    : new THREE.MeshPhongMaterial({ color: L, emissive: L.clone().multiplyScalar(.32), flatShading: true, shininess: 0, specular: 0x000000 });
  F2M.set(key, m); return m;
}
/* a chunky box: one-segment chamfer, straight-cut corners */
function cgeo(w, h, d, r){
  r = Math.min(r, w / 2 - .002, d / 2 - .002, h / 2 - .002);
  const k = 'c' + [w, h, d, r].map(v => v.toFixed(3)).join(',');
  if (GEO.has(k)) return GEO.get(k);
  const W = w - 2 * r, Dd = d - 2 * r, s = new THREE.Shape();
  s.moveTo(-W / 2, -Dd / 2); s.lineTo(W / 2, -Dd / 2); s.lineTo(W / 2, Dd / 2); s.lineTo(-W / 2, Dd / 2); s.lineTo(-W / 2, -Dd / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, h - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: LOW ? 1 : 3, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, r, 0); g.computeVertexNormals();
  GEO.set(k, g); return g;
}
const K = (par, w, h, d, m, x, y, z, o) => mesh(par, cgeo(w, h, d, (o && o.r) || Math.min(.06, w * .2, h * .2, d * .2)), m, x, y, z, o);
const O8 = (par, rt, rb, h, m, x, y, z, o) => CYL(par, rt, rb, h, (o && o.seg) || 12, m, x, y, z, o);

/* every piece stands on its own base: a slab with a darker rim, like a diorama island */
function base(g, w, d, fam, round){
  fam = fam || 'cream';
  if (round){ O8(g, w + .06, w + .1, .06, fm(fam, 't'), 0, 0, 0, { seg: 32 }); O8(g, w, w, .14, fm(fam), 0, .06, 0, { seg: 32 }); }
  else { K(g, w + .1, .06, d + .1, fm(fam, 't'), 0, 0, 0, { r: .03 }); K(g, w, .14, d, fm(fam), 0, .06, 0, { r: .06 }); }
  return .2;
}

/* the room's name, painted across its far wall and cropped by it */
const WORDS = [];
/* the room's name on its far wall: a small numbered line, a hairline, then the word, whole and centred */
function wallType(i){
  const rm = ROOMS[i], word = THEME[rm.side].mot;
  const col = THEME[rm.side].encre;
  const W = 2048, [c0, g0] = makeCanvas(W, 10);
  const px = fitText(g0, word, W * .98, 1400), lab = Math.round(px * .085);
  const H = Math.round(px * .8 + lab * 2.4), [c, g] = makeCanvas(W, H);
  g.fillStyle = col; g.strokeStyle = col; g.textBaseline = 'alphabetic';
  g.font = '700 ' + lab + 'px "JetBrains Mono Variable", ui-monospace, monospace';
  g.globalAlpha = .78; g.fillText(String(i + 1).padStart(2, '0') + ' / 0' + N, W * .01, lab);
  g.textAlign = 'right'; g.fillText(SIDE_LABEL[rm.side].toUpperCase(), W * .99, lab); g.textAlign = 'left';
  g.globalAlpha = .45; g.fillRect(W * .01, lab * 1.45, W * .98, Math.max(3, lab * .08)); g.globalAlpha = 1;
  posterFont(g, px); g.fillText(word, W * .01, H - px * .03);
  let w = i === LAST ? 7.4 : Math.min(rm.w * .62, 7.8), h = w * H / W;
  if (h > 2.9){ w *= 2.9 / h; h = 2.9; }
  const f = frameOf(i), y = RH - (i === LAST ? .5 : 1.0) - h / 2;
  const pl = plane(f, w, h, decal(texFrom(c), { transparent: true }), 0, y, .012);
  WORDS[i] = { pl, y, a: -1 };
}
const OWN = [];
function frameOf(i){
  const rm = ROOMS[i], g = new THREE.Group(); (OWN[i] = OWN[i] || []).push(g); g.position.copy(rm.f).addScaledVector(rm.n, WT / 2 + .005); g.rotation.y = rm.ry; world.add(g);
  return g;
}
function stand(i, dist){
  const rm = ROOMS[i], g = new THREE.Group(); (OWN[i] = OWN[i] || []).push(g);
  g.position.copy(rm.f).addScaledVector(rm.n, dist); g.rotation.y = rm.ry; world.add(g);
  g.userData.dist = dist; return g;
}

/* ══ les pièces ══════════════════════════════════════════════ */
/* dessine une image du projet pour qu'elle remplisse un cadre, sans la déformer */
function couvrir(g, img, w, h, haut){
  const k = Math.max(w / img.width, h / img.height), iw = img.width * k, ih = img.height * k;
  g.drawImage(img, (w - iw) / 2, haut ? 0 : (h - ih) / 2, iw, ih);
}
function imageTex(key, w, h){
  const [c, g] = makeCanvas(w, h), t = texFrom(c), peindre = () => { couvrir(g, IMG[key], w, h, true); t.needsUpdate = true; };
  if (IMG[key]) peindre(); else { g.fillStyle = '#2A2E3C'; g.fillRect(0, 0, w, h); (ATTENTE[key] = ATTENTE[key] || []).push(peindre); }
  return t;
}

/* ── Innov'Events : une scène de spectacle, l'application en vedette ── */
const ETATS = [['BROUILLON', '#8C8A85'], ['ENVOYÉ', '#1F3FC4'], ['ACCEPTÉ', '#1E8E4E']];
function dessinerDevis(g, n, k){
  g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, 420, 580);
  g.fillStyle = '#FFC61A'; g.fillRect(0, 0, 420, 92);
  g.fillStyle = HEX.black; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  posterFont(g, 78); g.fillText('DEVIS', 30, 75);
  g.fillStyle = '#D9D4C6'; [0, 1, 2, 3].forEach(r => { g.fillRect(30, 130 + r * 48, [210, 170, 230, 150][r], 14); g.fillRect(330, 130 + r * 48, 60, 14); });
  g.fillStyle = HEX.black; g.fillRect(30, 330, 360, 4); posterFont(g, 46); g.fillText('TOTAL TTC', 30, 388);
  g.fillStyle = '#E3291C'; g.fillRect(290, 352, 100, 36);
  /* le tampon tombe sur la feuille */
  g.save(); g.translate(210, 480); g.rotate(-.1); const s = 1 + (1 - k) * 1.1; g.scale(s, s); g.globalAlpha = k;
  g.strokeStyle = g.fillStyle = ETATS[n][1]; g.lineWidth = 9; g.strokeRect(-165, -46, 330, 92);
  const px = fitText(g, ETATS[n][0], 290, 80); g.textAlign = 'center'; g.fillText(ETATS[n][0], 0, px * .36); g.restore(); g.textAlign = 'left';
}
function projecteur(par, x, y, z, couleur, rz){
  const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.z = rz; par.add(p);
  K(p, .05, .16, .05, fm('ink', 't'), 0, -.1, 0, { r: .01 });
  O8(p, .13, .17, .34, fm('ink'), 0, -.44, 0, { seg: 16 });
  const l = new THREE.Mesh(new THREE.CircleGeometry(.15, 20), flat(couleur)); l.rotation.x = Math.PI / 2; l.position.y = -.445; p.add(l);
  const fx = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.9, 28, 1, true), new THREE.MeshBasicMaterial({ map: gradTex([[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,.85)']], 4, 128), color: lin(couleur), transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  fx.position.y = -1.38; p.add(fx);
  return p;
}
function treillis(par, x, y, z, longueur, axe){
  const t = new THREE.Group(); t.position.set(x, y, z); if (axe === 'x') t.rotation.z = -Math.PI / 2; par.add(t);
  [[-.1, -.1], [.1, -.1], [-.1, .1], [.1, .1]].forEach(q => O8(t, .025, .025, longueur, fm('steel'), q[0], 0, q[1], { seg: 8 }));
  const n = Math.round(longueur / .32);
  for (let k = 0; k <= n; k++){ const yy = Math.min(longueur - .03, k * longueur / n); K(t, .22, .03, .22, fm('steel', k % 2 ? 't' : 'm'), 0, yy, 0, { r: .008 }); }
  return t;
}
function buildInnov(i){
  const g = stand(i, 2.9), b = base(g, 6.2, 4.3, 'cream');
  const S = b + .42;
  /* le plateau, son nez jaune et ses marches */
  K(g, 4.9, .42, 2.1, fm('ink'), 0, b, -.85, { r: .04 }); K(g, 4.94, .1, .06, fm('jaune'), 0, S - .12, .21, { r: .015 });
  K(g, 1.1, .28, .3, fm('ink', 'f'), 1.35, b, .36, { r: .03 }); K(g, 1.1, .14, .3, fm('ink', 'f'), 1.35, b, .64, { r: .03 });
  /* le pont de lumière */
  treillis(g, -2.45, b, -.5, 4.0); treillis(g, 2.45, b, -.5, 4.0); treillis(g, -2.55, b + 4.0, -.5, 5.1, 'x');
  [-2.45, 2.45].forEach(x => K(g, .6, .07, .6, fm('steel', 't'), x, b, -.5, { r: .02 }));
  const spots = [[-1.75, '#FFC61A', .26], [-.6, '#FF5A4A', .1], [.6, '#5B7BFF', -.1], [1.75, '#FFC61A', -.26]].map(q => projecteur(g, q[0], b + 3.92, -.35, q[1], q[2]));
  /* le grand écran : de vraies captures de l'application, l'une après l'autre */
  const vues = ['site', 'bord', 'devis', 'client'].map(k => imageTex(k, 1024, 640)), ecranM = decal(vues[0]);
  K(g, 3.5, 2.24, .12, fm('ink', 't'), -.25, S + .42, -1.35, { r: .04 }); plane(g, 3.36, 2.1, ecranM, -.25, S + 1.54, -1.28);
  [-1.3, .8].forEach(x => K(g, .1, .46, .1, fm('steel'), x, S, -1.35, { r: .02 }));
  /* l'application mobile, en géant, sur son socle rouge */
  const tel = new THREE.Group(); tel.position.set(1.8, S, -.35); tel.rotation.y = -.32; g.add(tel);
  O8(tel, .5, .54, .16, fm('rouge'), 0, 0, 0, { seg: 28 });
  const corps = new THREE.Group(); corps.position.y = .2; tel.add(corps);
  mesh(corps, telGeo(.98, 1.84, .14, .09), fm('ink', 't'), 0, 0, 0);
  const ecranTel = new THREE.Mesh(telFace(.9, 1.76, .1), decal(imageTex('tel', 540, 1056))); ecranTel.position.set(0, .04, .062); corps.add(ecranTel);
  /* le chevalet et son devis, tamponné sous vos yeux */
  const [dc, dg] = makeCanvas(420, 580); dessinerDevis(dg, 0, 1); const devisT = texFrom(dc);
  const ch = new THREE.Group(); ch.position.set(-1.95, S, -.1); ch.rotation.y = .34; g.add(ch);
  [-.3, .3].forEach(x => K(ch, .05, 1.75, .05, fm('wood'), x, 0, -.06, { rz: -x * .18, r: .012 })); K(ch, .05, 1.6, .05, fm('wood', 't'), 0, 0, -.32, { rx: .16, r: .012 });
  K(ch, .9, .06, .14, fm('wood', 't'), 0, .42, .02, { r: .015 });
  const feuille = new THREE.Group(); feuille.position.set(0, .48, .02); feuille.rotation.x = -.07; ch.add(feuille);
  K(feuille, .9, 1.24, .04, fm('cream', 'f'), 0, 0, 0, { r: .012 }); plane(feuille, .86, 1.187, decal(devisT), 0, .62, .024);
  /* les enceintes et le public */
  [-2.62, 2.62].forEach(x => { const e = new THREE.Group(); e.position.set(x, b, .55); g.add(e);
    K(e, .52, 1.15, .46, fm('ink'), 0, 0, 0, { r: .04 }); [[.34, .19], [.8, .12]].forEach(q => { O8(e, q[1], q[1], .03, fm('ink', 't'), 0, 0, 0, { seg: 24 }).rotation.x = Math.PI / 2; const m = e.children[e.children.length - 1]; m.position.set(0, q[0], .24); const c = O8(e, q[1] * .4, q[1] * .4, .03, fm('jaune'), 0, 0, 0, { seg: 16 }); c.rotation.x = Math.PI / 2; c.position.set(0, q[0], .255); }); });
  const SIEGES = ['rouge', 'jaune', 'bleu'];
  [1.25, 1.82].forEach((z, r) => { for (let k = 0; k < 6; k++){ const x = (k - 2.5) * .62 + (r ? .0 : .0); const c = new THREE.Group(); c.position.set(x, b, z); g.add(c);
    const f = SIEGES[(k + r) % 3]; K(c, .4, .08, .36, fm(f), 0, .3, 0, { r: .03 }); K(c, .4, .4, .07, fm(f), 0, .36, .17, { r: .03 });
    [[-.15, -.13], [.15, -.13], [-.15, .13], [.15, .13]].forEach(q => O8(c, .018, .018, .3, fm('ink', 't'), q[0], 0, q[1], { seg: 6 })); } });
  /* les confettis tombent quand le devis est accepté */
  const CF = LOW ? 36 : 80, confG = new THREE.PlaneGeometry(.075, .05), conf = [];
  const teintes = [0xFFC61A, 0xE3291C, 0x5B7BFF, 0xF3F1EC].map(c => flat(c, { side: THREE.DoubleSide }));
  for (let k = 0; k < CF; k++){ const m = new THREE.Mesh(confG, teintes[k % 4]), r = n => { const v = Math.sin(k * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
    m.userData = { x: (r(1) - .5) * 4.8, z: -1.1 + r(2) * 2.6, v: .75 + r(3) * .6, d: r(4) * 1.1, s: r(5) * 6 }; m.visible = false; g.add(m); conf.push(m); }
  wallType(i);
  let vue = 0, dernier = -1;
  anim.push(t => {
    const v = Math.floor(t / 3.4) % vues.length; if (v !== vue){ vue = v; ecranM.map = vues[v]; }
    if (!REDUCED) spots.forEach((p, k) => { p.rotation.z = [.26, .1, -.1, -.26][k] + Math.sin(t * .8 + k * 1.7) * .2; p.rotation.x = Math.sin(t * .6 + k) * .14; });
    corps.position.y = .24 + Math.sin(t * 1.3) * .035;
    /* un cycle de neuf secondes : brouillon, envoyé, accepté */
    const u = t % 9, n = Math.floor(u / 3), k = REDUCED ? 1 : clamp((u - n * 3) / .28, 0, 1), cle = n * 100 + Math.round(k * 12);
    if (cle !== dernier){ dernier = cle; dessinerDevis(dg, n, ease(k)); devisT.needsUpdate = true; }
    conf.forEach(m => { const q = m.userData, a = u - 6.2 - q.d, y = b + 3.9 - a * q.v * 1.9; m.visible = !REDUCED && n === 2 && a > 0 && y > b + .05;
      if (m.visible){ m.position.set(q.x + Math.sin(a * 3 + q.s) * .14, y, q.z); m.rotation.set(a * 4 + q.s, a * 3, q.s); } });
  });
  return g;
}
/* une dalle au sommet arrondi : portes, fenêtres */
function archGeo(w, h, r, depth){
  const k = 'a' + [w, h, r, depth].map(v => v.toFixed(3)).join(',');
  if (GEO.has(k)) return GEO.get(k);
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - r); s.quadraticCurveTo(w / 2, h, w / 2 - r, h);
  s.lineTo(-w / 2 + r, h); s.quadraticCurveTo(-w / 2, h, -w / 2, h - r); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .015, bevelSize: .015, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -depth / 2); g.computeVertexNormals(); GEO.set(k, g); return g;
}
function rectArrondi(w, h, r){
  const s = new THREE.Shape(), x = -w / 2;
  s.moveTo(x + r, 0); s.lineTo(x + w - r, 0); s.quadraticCurveTo(x + w, 0, x + w, r); s.lineTo(x + w, h - r); s.quadraticCurveTo(x + w, h, x + w - r, h);
  s.lineTo(x + r, h); s.quadraticCurveTo(x, h, x, h - r); s.lineTo(x, r); s.quadraticCurveTo(x, 0, x + r, 0); return s;
}
function telGeo(w, h, r, d){ const g = new THREE.ExtrudeGeometry(rectArrondi(w, h, r), { depth: d, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -d / 2); g.computeVertexNormals(); return g; }
function telFace(w, h, r){ const g = new THREE.ShapeGeometry(rectArrondi(w, h, r), 8), p = g.attributes.position, uv = g.attributes.uv; for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / w + .5, p.getY(k) / h); return g; }

/* un téléphone géant qui montre une vraie capture ; `verre` est l'écran, pour pouvoir changer sa vue */
function telephone(par, key, x, y, z, k, ry, fam){
  const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.y = ry || 0; p.scale.setScalar(k); par.add(p);
  mesh(p, telGeo(.98, 2.0, .15, .09), fm(fam || 'ink', 't'), 0, 0, 0);
  const verre = new THREE.Mesh(telFace(.9, 1.92, .11), decal(imageTex(key, 540, 1152))); verre.position.set(0, .04, .062); p.add(verre);
  p.userData.verre = verre; return p;
}
/* un grand écran sur deux pieds */
function ecran(par, key, x, y, z, w, ry, fam, haut){
  haut = haut || .5;
  const h = w * .6, e = new THREE.Group(); e.position.set(x, y, z); e.rotation.y = ry || 0; par.add(e);
  [-w * .3, w * .3].forEach(q => K(e, .1, haut, .1, fm('steel'), q, 0, 0, { r: .02 }));
  K(e, w + .14, h + .14, .12, fm(fam || 'ink', 't'), 0, haut - .08, 0, { r: .04 });
  const verre = plane(e, w, h, decal(imageTex(key, 1000, 600)), 0, haut - .01 + h / 2, .068); e.userData.verre = verre; return e;
}

/* ── Ressort : une salle d'entraînement, et l'application posée sur un vrai ressort ── */
function haltere(par, x, y, z, k, ry){
  const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = ry || 0; h.scale.setScalar(k); par.add(h);
  const axe = (r, l, m, px) => { const c = O8(h, r, r, l, m, 0, 0, 0, { seg: 16 }); c.rotation.z = Math.PI / 2; c.position.set(px, .17, 0); };
  axe(.035, .5, fm('steel'), 0); [-1, 1].forEach(s => { axe(.17, .1, fm('ink'), s * .2); axe(.13, .08, fm('or'), s * .29); });
}
function kettlebell(par, x, y, z, k, fam){
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(k); par.add(g);
  mesh(g, new THREE.SphereGeometry(.24, 16, 12), fm(fam), 0, .22, 0);
  const a = mesh(g, new THREE.TorusGeometry(.14, .035, 8, 24, Math.PI), fm(fam, 't'), 0, .42, 0); a.scale.y = 1.15;
}
function buildRessort(i){
  const g = stand(i, 2.9), b = base(g, 6.0, 4.0, 'nuit');
  K(g, 5.6, .05, 3.6, fm('ink', 't'), 0, b, 0, { r: .02 }); const sol = b + .05;
  /* le ressort : il se tasse et se détend, le téléphone suit */
  O8(g, 1.0, 1.06, .16, fm('or', 't'), 0, sol, .1, { seg: 40 });
  class Helice extends THREE.Curve { getPoint(t){ const a = t * Math.PI * 2 * 5; return new THREE.Vector3(Math.cos(a) * .52, t, Math.sin(a) * .52); } }
  const spire = new THREE.Mesh(new THREE.TubeGeometry(new Helice(), LOW ? 90 : 180, .065, 8), fm('or')); spire.position.set(0, sol + .2, .1); spire.castShadow = true; g.add(spire);
  const plateau = new THREE.Group(); plateau.position.set(0, 0, .1); g.add(plateau);
  O8(plateau, .78, .74, .12, fm('ink', 'f'), 0, 0, 0, { seg: 40 }); O8(plateau, .8, .8, .03, fm('or'), 0, .12, 0, { seg: 40 });
  const centre = telephone(plateau, 'chrono', 0, .16, 0, 1.12, 0, 'steel');
  /* l'anneau du chrono, en vrai, derrière le téléphone */
  const anneau = new THREE.Group(); anneau.position.set(0, 1.3, -.28); plateau.add(anneau);
  anneau.add(new THREE.Mesh(new THREE.TorusGeometry(1.42, .05, 8, 96), fm('nuit', 'f')));
  const tour = new THREE.Mesh(new THREE.TorusGeometry(1.42, .085, 10, 120), flat(FAM.or)); tour.rotation.set(0, Math.PI, Math.PI / 2); anneau.add(tour);
  const total = tour.geometry.index.count, SEG = 120, RAD_ = 10;
  /* l'index du tore tourne par cercle : on le range par segment pour pouvoir le vider comme un cadran */
  const src = tour.geometry.index.array, tri = []; for (let s = 0; s < SEG; s++) for (let r = 0; r < RAD_; r++){ const o = (r * SEG + s) * 6; for (let q = 0; q < 6; q++) tri.push(src[o + q]); }
  tour.geometry.setIndex(tri);
  /* les deux autres écrans, de part et d'autre */
  const gauche = telephone(g, 'progres', -1.95, sol + .34, -.35, .98, .3, 'steel'), droite = telephone(g, 'exercice', 1.95, sol + .34, -.35, .98, -.3, 'steel');
  [-1.95, 1.95].forEach(x => { K(g, 1.3, .34, .9, fm('ink', 'f'), x, sol, -.35, { r: .05 }); K(g, 1.32, .05, .92, fm('or'), x, sol + .2, -.35, { r: .015 }); });
  /* le matériel */
  K(g, 1.9, .06, .7, fm('or', 't'), -1.7, sol, 1.25, { r: .025 });
  haltere(g, -2.15, sol + .06, 1.25, 1.15, .35); haltere(g, -1.35, sol + .06, 1.2, 1.15, -.25);
  kettlebell(g, 1.15, sol, 1.25, 1.1, 'or'); kettlebell(g, 1.75, sol, 1.35, .9, 'ink'); kettlebell(g, 2.28, sol, 1.15, 1.25, 'steel');
  wallType(i);
  anim.push(t => {
    const s = REDUCED ? 0 : Math.sin(t * 2.1), h = .56 + s * .1; spire.scale.y = h; plateau.position.y = sol + .2 + h;
    gauche.position.y = sol + .36 + (REDUCED ? 0 : Math.sin(t * 1.2) * .03); droite.position.y = sol + .36 + (REDUCED ? 0 : Math.sin(t * 1.2 + 1.6) * .03);
    const part = REDUCED ? .88 : 1 - (t % 12) / 12; tour.geometry.setDrawRange(0, Math.floor(total / 6 / RAD_ * part) * RAD_ * 6);
  });
  return g;
}

/* ── Studio DAC : la maquette d'une maison de pierre, qui se construit bloc par bloc ── */
function olivier(par, x, y, z, k){
  const o = new THREE.Group(); o.position.set(x, y, z); o.scale.setScalar(k); par.add(o);
  O8(o, .05, .09, .5, fm('wood', 't'), 0, 0, 0, { seg: 7 }).rotation.z = .12;
  [[0, .72, 0, .32], [-.24, .6, .08, .22], [.22, .64, -.06, .24], [.04, .9, .1, .2]].forEach((q, n) => mesh(o, new THREE.IcosahedronGeometry(q[3], 1), fm('olive', n % 2 ? 'f' : 'm'), q[0], q[1], q[2]));
  return o;
}
function cypres(par, x, y, z, k){ const c = new THREE.Group(); c.position.set(x, y, z); c.scale.setScalar(k); par.add(c); O8(c, .03, .04, .16, fm('wood', 't'), 0, 0, 0); const m = mesh(c, new THREE.SphereGeometry(.2, 10, 10), fm('olive', 't'), 0, .78, 0); m.scale.y = 3.3; return c; }
function toit(w, h, d){ const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.lineTo(-d / 2, 0); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g; }
function buildDac(i){
  const g = stand(i, 2.9), b = base(g, 6.2, 4.0, 'cream');
  ecran(g, 'dacAccueil', -.75, b, -1.45, 3.7, 0, 'pierre', 1.35);
  /* la table à tréteaux et le terrain */
  const T = b + .72;
  K(g, 4.3, .1, 2.1, fm('wood'), -.5, T - .1, .55, { r: .03 });
  [-2.2, 1.2].forEach(x => [-.1, 1.2].forEach(z => K(g, .1, .62, .1, fm('wood', 't'), x, b, z, { r: .02 })));
  const m = new THREE.Group(); m.position.set(-.5, T, .55); g.add(m);
  K(m, 3.9, .08, 1.8, fm('sand'), 0, 0, 0, { r: .03 }); K(m, 1.0, .03, .55, fm('eau'), 1.15, .07, .45, { r: .01 }); K(m, 1.16, .02, .71, fm('cream', 'f'), 1.15, .066, .45, { r: .006 });
  /* chaque morceau de la maison tombe à sa place, comme les blocs de l'outil d'administration */
  const blocs = [], poser = (fn, y) => { const q = new THREE.Group(); m.add(q); fn(q); blocs.push({ q, y: y || 0 }); };
  const S = .08, P = fm('pierre'), PF = fm('pierre', 'f'), TU = fm('tuile');
  poser(q => K(q, 1.5, .66, .8, P, -.55, S, -.25, { r: .02 }));
  poser(q => K(q, .8, .46, .7, PF, .6, S, -.3, { r: .02 }));
  poser(q => K(q, .62, .95, .62, PF, -1.5, S, -.3, { r: .02 }));
  poser(q => mesh(q, toit(1.6, .26, .92), TU, -.55, S + .66, -.25));
  poser(q => mesh(q, toit(.9, .2, .82), TU, .6, S + .46, -.3));
  poser(q => mesh(q, new THREE.ConeGeometry(.54, .26, 4), TU, -1.5, S + 1.08, -.3).rotation.y = Math.PI / 4);
  poser(q => { mesh(q, archGeo(.36, .5, .18, .05), fm('wood', 't'), -.55, S, .16); [-1.02, -.1].forEach(x => K(q, .18, .26, .04, fm('ink'), x, S + .24, .155, { r: .008 })); });
  poser(q => { K(q, .5, .3, .04, fm('ink'), .6, S + .02, .06, { r: .008 }); K(q, .16, .24, .04, fm('ink'), -1.5, S + .5, .02, { r: .008 }); });
  poser(q => { [.3, .9].forEach(x => K(q, .05, .42, .05, fm('wood', 't'), x, S, .42, { r: .01 })); K(q, .8, .05, .62, fm('wood'), .6, S + .42, .2, { r: .01 }); });
  poser(q => olivier(q, -1.0, S, .52, .78)); poser(q => olivier(q, .2, S, .62, .56)); poser(q => { cypres(q, -1.78, S, .4, .62); cypres(q, 1.68, S, -.5, .7); cypres(q, 1.38, S, -.62, .55); });
  /* le site sur téléphone, et les plans roulés */
  K(g, 1.25, .5, .95, fm('pierre'), 2.3, b, -.15, { r: .05 });
  const tel = telephone(g, 'dacTel', 2.3, b + .5, -.15, 1.1, -.26, 'pierre');
  const plans = new THREE.Group(); plans.position.set(2.35, b, 1.2); g.add(plans); O8(plans, .2, .17, .5, fm('tuile'), 0, 0, 0, { seg: 18 });
  [[0, 0, .1], [-.08, .05, -.14], [.08, -.04, .2]].forEach(q => { O8(plans, .05, .05, .95, fm('cream', 'f'), q[0], .12, q[1], { seg: 12 }).rotation.z = -q[2]; });
  /* la lampe d'architecte */
  const l = new THREE.Group(); l.position.set(-2.35, T, 1.2); g.add(l); O8(l, .13, .15, .04, fm('ink'), 0, 0, 0, { seg: 20 });
  const b1 = K(l, .03, .8, .03, fm('ink'), 0, .03, 0, { r: .006 }); b1.rotation.z = .25; const b2 = K(l, .03, .7, .03, fm('ink'), -.2, .79, 0, { r: .006 }); b2.rotation.z = -1.05;
  const abat = mesh(l, new THREE.ConeGeometry(.17, .22, 20, 1, true), fm('ink'), .42, 1.08, 0); abat.material = abat.material.clone(); abat.material.side = THREE.DoubleSide;
  wallType(i);
  anim.push(t => {
    const u = REDUCED ? 9 : t % 15;
    blocs.forEach((o, k) => { const e = clamp((u - k * .32) / .55, 0, 1), f = clamp((u - 13.4 - (blocs.length - k) * .06) / .5, 0, 1), v = ease(e) * (1 - ease(f)); o.q.visible = v > .01; o.q.position.y = (1 - v) * 1.5; o.q.scale.setScalar(.55 + .45 * v); });
    tel.position.y = b + .53 + (REDUCED ? 0 : Math.sin(t * 1.2) * .025);
  });
  return g;
}

/* ── Luch Vintage : la boutique, son portant qui tourne et son comptoir ── */
function vetement(par, kind, fam, fam2){
  const v = new THREE.Group(); par.add(v);
  const crochet = mesh(v, new THREE.TorusGeometry(.05, .011, 6, 16, Math.PI * 1.4), fm('steel'), 0, .1, 0); crochet.rotation.z = -.5; K(v, .5, .025, .03, fm('wood'), 0, .01, 0, { r: .006 });
  const s = new THREE.Shape(), L = kind === 'robe' ? 1.18 : kind === 'manteau' ? 1.05 : .74, e = kind === 'robe' ? .2 : .29, bas = kind === 'robe' ? .36 : .28;
  s.moveTo(-.08, 0); s.lineTo(-e, -.07); if (kind !== 'robe'){ s.lineTo(-e - .17, -.56); s.lineTo(-e - .03, -.6); s.lineTo(-e + .05, -.3); } else s.lineTo(-.17, -.42);
  s.lineTo(-bas, -L); s.lineTo(bas, -L);
  if (kind !== 'robe'){ s.lineTo(e - .05, -.3); s.lineTo(e + .03, -.6); s.lineTo(e + .17, -.56); } else s.lineTo(.17, -.42); s.lineTo(e, -.07); s.lineTo(.08, 0); s.quadraticCurveTo(0, -.11, -.08, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: .09, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -.045);
  mesh(v, g, fm(fam), 0, 0, 0);
  [1, -1].forEach(c => { if (kind === 'robe') K(v, .36, .06, .02, fm(fam2), 0, -.44, c * .075, { r: .006 });
    else { K(v, .03, L - .14, .02, fm(fam2), 0, -L + .02, c * .07, { r: .005 }); [-.14, .14].forEach(x => K(v, .13, .11, .02, fm(fam2), x, -L + .16, c * .07, { r: .006 })); } });
  return v;
}
function sac(par, x, y, z, k, fam){ const s = new THREE.Group(); s.position.set(x, y, z); s.scale.setScalar(k); s.rotation.y = x; par.add(s); K(s, .5, .6, .24, fm(fam), 0, 0, 0, { r: .015 }); K(s, .5, .07, .245, fm(fam, 't'), 0, .44, 0, { r: .006 }); [.1, -.1].forEach(q => mesh(s, new THREE.TorusGeometry(.1, .013, 6, 16, Math.PI), fm('cream'), 0, .6, q)); }
function buildLuch(i){
  const g = stand(i, 2.9), b = base(g, 6.2, 4.0, 'rose');
  O8(g, 1.55, 1.55, .05, fm('vert'), -1.2, b, .45, { seg: 48 }); O8(g, 1.36, 1.36, .03, fm('rose', 'f'), -1.2, b + .05, .45, { seg: 48 });
  /* la vitrine : le vrai site */
  const vue = ecran(g, 'luchAccueil', -.35, b, -1.5, 3.9, 0, 'vert', 1.05), vues = ['luchAccueil', 'luchCatalogue', 'luchArticle', 'luchPanier'].map(k => imageTex(k, 1000, 600));
  /* le portant rond */
  const P = new THREE.Group(); P.position.set(-1.2, b + .08, .45); g.add(P);
  O8(P, .36, .4, .06, fm('or', 't'), 0, 0, 0, { seg: 28 }); O8(P, .035, .035, 1.72, fm('or'), 0, .06, 0, { seg: 14 });
  const R_ = new THREE.Group(); R_.position.y = 1.64; P.add(R_); const c = mesh(R_, new THREE.TorusGeometry(.92, .026, 8, 64), fm('or'), 0, 0, 0); c.rotation.x = Math.PI / 2;
  [0, 1, 2].forEach(k => { const q = O8(R_, .016, .016, 1.84, fm('or'), 0, 0, 0, { seg: 8 }); q.rotation.set(Math.PI / 2, 0, k * Math.PI / 3); q.position.set(-Math.sin(k * Math.PI / 3) * -.92, 0, -Math.cos(k * Math.PI / 3) * .92); q.visible = false; K(R_, 1.84, .03, .03, fm('or'), 0, -.015, 0, { ry: k * Math.PI / 3, r: .008 }); });
  const habits = [['manteau', 'camel', 'ink'], ['robe', 'vert', 'or'], ['chemise', 'cream', 'rouille'], ['manteau', 'rouille', 'cream'], ['chemise', 'jean', 'cream'], ['robe', 'moutarde', 'vert'], ['manteau', 'ink', 'or'], ['chemise', 'rose', 'vert'], ['robe', 'rouille', 'cream'], ['chemise', 'camel', 'ink']].map((q, k) => {
    const a = k / 10 * Math.PI * 2, h = new THREE.Group(); h.position.set(Math.cos(a) * .92, -.12, Math.sin(a) * .92); h.rotation.y = -a; R_.add(h); return vetement(h, q[0], q[1], q[2]); });
  /* le comptoir, la caisse, les boîtes */
  K(g, 1.9, .86, .72, fm('vert'), 1.72, b, -.2, { r: .05 }); K(g, 2.0, .08, .82, fm('cream', 'f'), 1.72, b + .86, -.2, { r: .025 }); [-.6, -.2, .2, .6].forEach(x => K(g, .04, .66, .02, fm('or'), 1.72 + x, b + .1, .165, { r: .006 }));
  const tel = telephone(g, 'luchTel', 2.12, b + .94, -.25, .82, -.24, 'vert');
  [[.34, .2, 'rose'], [.28, .17, 'cream'], [.22, .15, 'rouille']].reduce((y, q) => { O8(g, q[0], q[0], q[1], fm(q[2]), 1.2, y, -.2, { seg: 28 }); O8(g, q[0] + .02, q[0] + .02, .05, fm(q[2], 't'), 1.2, y + q[1] - .03, -.2, { seg: 28 }); return y + q[1] + .02; }, b + .94);
  sac(g, 1.0, b, 1.15, 1.05, 'cream'); sac(g, 1.55, b, 1.3, .8, 'vert'); sac(g, 2.2, b, 1.05, 1.15, 'rouille');
  wallType(i);
  let n = 0;
  anim.push(t => {
    R_.rotation.y = REDUCED ? .2 : t * .32; if (!REDUCED) habits.forEach((h, k) => { h.rotation.z = Math.sin(t * 1.7 + k) * .035; });
    const v = Math.floor(t / 3.4) % vues.length; if (v !== n){ n = v; vue.userData.verre.material.map = vues[v]; }
    tel.position.y = b + .96 + (REDUCED ? 0 : Math.sin(t * 1.3) * .02);
  });
  return g;
}

/* deux timbres à côté de la lettre : m'écrire, et voir le code */
const SOCIALS = [
  { n: '01', k: 'Courriel', mono: '@', name: 'Écrivez-moi', h: 'contact@rascleromain.fr', url: 'mailto:contact@rascleromain.fr', bg: '#2B4BFF', fg: '#FFFFFF', ac: '#FFD23F', rz: -.05 },
  { n: '02', k: 'Code', mono: 'GH', name: 'GitHub', h: '@RomainRas', url: 'https://github.com/RomainRas', bg: '#0E1220', fg: '#FFFFFF', ac: '#FFFFFF', rz: .045 }
];
function stampTex(so){
  const W = 500, H = 620, [c, g] = makeCanvas(W, H), r = 9, step = 25;
  g.fillStyle = '#FFFDF8'; g.fillRect(0, 0, W, H);
  /* bite the perforations out of the paper edge */
  g.globalCompositeOperation = 'destination-out';
  for (let x = 0; x <= W; x += step){ g.beginPath(); g.arc(x, 0, r, 0, Math.PI * 2); g.arc(x, H, r, 0, Math.PI * 2); g.fill(); }
  for (let y = 0; y <= H; y += step){ g.beginPath(); g.arc(0, y, r, 0, Math.PI * 2); g.arc(W, y, r, 0, Math.PI * 2); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  const m = 26; g.fillStyle = so.bg; g.fillRect(m, m, W - 2 * m, H - 2 * m);
  if (so.bg === '#FFFFFF'){ g.strokeStyle = so.ac; g.lineWidth = 6; g.strokeRect(m + 3, m + 3, W - 2 * m - 6, H - 2 * m - 6); }
  g.fillStyle = so.fg; g.font = '600 24px "JetBrains Mono Variable", ui-monospace, monospace'; g.textBaseline = 'top';
  g.fillText(('N° ' + so.n + ' · ' + so.k).toUpperCase(), m + 26, m + 26); g.textAlign = 'right'; g.fillText('↗', W - m - 26, m + 22); g.textAlign = 'left';
  g.fillStyle = so.ac; g.textBaseline = 'alphabetic'; posterFont(g, 250); g.fillText(so.mono, m + 18, m + 330);
  g.fillStyle = so.fg; posterFont(g, 62); g.fillText(so.name.toUpperCase(), m + 26, H - m - 74);
  g.globalAlpha = .72; g.font = '500 24px "JetBrains Mono Variable", ui-monospace, monospace'; g.fillText(so.h, m + 28, H - m - 32); g.globalAlpha = 1;
  return texFrom(c);
}
const STAMPS = [];
/* ── la sortie : une grande lettre qui sort de son enveloppe ── */
function letterTex(){
  const [c, g] = makeCanvas(900, 640);
  g.fillStyle = HEX.paper; g.fillRect(0, 0, 900, 640);
  g.fillStyle = HEX.bleu; g.fillRect(0, 0, 900, 14);
  g.fillStyle = HEX.black; posterFont(g, 112); g.fillText('BONJOUR,', 50, 128);
  g.fillStyle = HEX.bleu; g.fillText('ÉCRIVEZ-MOI.', 50, 228);
  g.font = '500 30px "Geist Mono Variable", monospace'; g.fillStyle = '#5C5B58'; g.fillText('JE RÉPONDS DIRECTEMENT — ROMAIN', 54, 284);
  return texFrom(c);
}
function buildContact(i){
  const f = frameOf(i), W = 4.8, Hh = 3.0, y0 = .7; f.userData.dist = 2.2; f.userData.wall = true;
  /* the flap lies open against the wall, the body is a soft slab, the letter rises out between them */
  const tri = (pts, d) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => s.lineTo(p[0], p[1])); s.lineTo(pts[0][0], pts[0][1]);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2 }); g.computeVertexNormals(); return g; };
  mesh(f, tri([[-W / 2 + .02, 0], [W / 2 - .02, 0], [0, Hh * .52]], .04), fm('accent', 't'), 0, y0 + Hh - .02, .015);
  const letter = new THREE.Group(); f.add(letter);
  K(letter, W - .5, Hh - .3, .04, fm('cream', 'f'), 0, y0 + .1, .1, { r: .015 });
  const lh = Hh - .42; plane(letter, lh * 900 / 640, lh, decal(letterTex()), 0, y0 + .1 + (Hh - .3) / 2, .125);
  K(f, W, Hh, .2, fm('cream'), 0, y0, .1, { r: .06 });
  mesh(f, tri([[-W / 2 + .06, .06], [-W / 2 + .06, Hh - .08], [-.15, Hh * .46]], .03), fm('cream', 'f'), 0, y0, .2);
  mesh(f, tri([[W / 2 - .06, .06], [W / 2 - .06, Hh - .08], [.15, Hh * .46]], .03), fm('cream', 'f'), 0, y0, .2);
  mesh(f, tri([[-W / 2 + .1, .04], [W / 2 - .1, .04], [0, Hh * .42]], .035), fm('accent'), 0, y0, .21);
  const seal = O8(f, .3, .3, .06, fm('ink'), 0, 0, 0, { seg: 24 }); seal.rotation.x = Math.PI / 2; seal.position.set(0, y0 + Hh * .42, .27);
  const face = new THREE.Mesh(new THREE.CircleGeometry(.27, 32), decal(badgeTex('@', HEX.black, HEX.paper), { transparent: true }));
  face.position.set(0, y0 + Hh * .42, .305); f.add(face);
  /* a paper plane circles the room */
  const pl = new THREE.Group(); world.add(pl);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, -.3, 0, -.3, 0, .05, -.15, 0, 0, .5, 0, .05, -.15, .3, 0, -.3], 3));
  pg.computeVertexNormals();
  pl.add(new THREE.Mesh(pg, new THREE.MeshPhongMaterial({ color: lin(C.paper), emissive: lin(C.paper).multiplyScalar(.32), side: THREE.DoubleSide, flatShading: true, shininess: 0, specular: 0x000000 })));
  /* the socials, stuck on the wall either side of the letter; each one opens its page */
  const shTex = gradTex([[0, 'rgba(0,0,0,.28)'], [.6, 'rgba(0,0,0,.12)'], [1, 'rgba(0,0,0,0)']], 128, 128, true);
  SOCIALS.forEach((so, k) => {
    const sx = (k ? 1 : -1) * 3.5, sy = 2.3, sw = 1.5, shh = sw * 620 / 500;
    const grp = new THREE.Group(); grp.position.set(sx, sy, .02); grp.rotation.z = so.rz; f.add(grp);
    const sh = plane(grp, sw * 1.25, shh * 1.2, new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), .04, -.08, 0);
    const face = plane(grp, sw, shh, decal(stampTex(so), { transparent: true }), 0, 0, .01);
    /* desktop: two either side of the letter; phone: one row above it */
    face.userData = { url: so.url, name: so.name, grp, want: 1, sc: 1, wide: V3(sx, sy, so.rz), narrow: V3((k - .5) * 1.9, 5.9, so.rz * .6) }; STAMPS.push(face);
  });
  anim.push((t, dt) => STAMPS.forEach(m => { const u = m.userData; u.sc += (u.want - u.sc) * (1 - Math.exp(-(dt || .016) * 12)); u.grp.scale.setScalar(u.sc * (STACK ? .9 : 1)); u.grp.position.z = .02 + (u.sc - 1) * 2; }));
  const rm = ROOMS[i], at = new THREE.Vector3(); f.getWorldPosition(at);
  wallType(i);
  let rise = 0;
  anim.push((t, dt) => {
    const u = REDUCED ? 0 : t * .5;
    pl.position.set(rm.cx + Math.sin(u) * 3, 3.2 + Math.sin(u * 2) * .3, rm.cz + Math.cos(u) * 1.6 + rm.n.z * 3);
    pl.rotation.set(0, u + Math.PI / 2, Math.sin(u * 2) * .3);
    const want = REDUCED ? 1 : 1 - smooth(12, 19, camera.position.distanceTo(at));
    rise += (want - rise) * (1 - Math.exp(-(dt || .016) * 3));
    letter.position.y = rise * 1.45 + Math.sin(t * 1.2) * .03 * rise;
  });
  return f;
}


/* ══ gates: one rounded portal per doorway, in the colour of the room it opens on,
   with a thin accent line inside and the room's number on a round badge ══ */
/* an arch as one outline: up the outside, over, down, then back up the inside */
function portalGeo(ow, oh, or, iw, ih, ir, depth){
  const s = new THREE.Shape();
  s.moveTo(-ow / 2, 0); s.lineTo(-ow / 2, oh - or); s.quadraticCurveTo(-ow / 2, oh, -ow / 2 + or, oh);
  s.lineTo(ow / 2 - or, oh); s.quadraticCurveTo(ow / 2, oh, ow / 2, oh - or); s.lineTo(ow / 2, 0);
  s.lineTo(iw / 2, 0); s.lineTo(iw / 2, ih - ir); s.quadraticCurveTo(iw / 2, ih, iw / 2 - ir, ih);
  s.lineTo(-iw / 2 + ir, ih); s.quadraticCurveTo(-iw / 2, ih, -iw / 2, ih - ir); s.lineTo(-iw / 2, 0); s.lineTo(-ow / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .04, bevelSize: .03, bevelSegments: LOW ? 1 : 3, curveSegments: LOW ? 6 : 14 });
  g.translate(0, 0, -depth / 2); g.computeVertexNormals(); return g;
}
function badgeTex(num, bg, fg){
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = bg; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; posterFont(g, 150); g.fillText(num, 128, 182);
  return texFrom(c);
}
function buildGates(){
  const T = .34, D = WT + .36;
  const frameG = portalGeo(DW + 2 * T, DH + T, 1.1, DW, DH, .78, D);
  const lineG = portalGeo(DW + .04, DH + .02, .8, DW - .12, DH - .06, .72, D + .12);
  DOORS.forEach((d, i) => {
    const rm = ROOMS[i], st = THEME[rm.side].porte, a = rm.nin.clone().negate();
    const g = new THREE.Group(); g.position.set(d.x, 0, d.z); g.rotation.y = Math.atan2(a.x, a.z); world.add(g);
    mesh(g, frameG, fm(st[0]), 0, 0, 0);
    mesh(g, lineG, flat(st[1]), 0, 0, 0, { noShadow: true });
    const tex = badgeTex(String(i + 1).padStart(2, '0'), st[2], st[3]);
    [1, -1].forEach(s => {
      const disc = O8(g, .36, .36, .06, fm(st[0], 't'), 0, 0, 0, { seg: 24 });
      disc.rotation.x = Math.PI / 2; disc.position.set(0, DH + T + .62, s * (D / 2 + .05));
      const face = new THREE.Mesh(new THREE.CircleGeometry(.33, 32), decal(tex, { transparent: true }));
      face.position.set(0, DH + T + .62, s * (D / 2 + .085)); if (s < 0) face.rotation.y = Math.PI; g.add(face);
    });
  });
}

/* ══ dressing: each room furnished along its side walls, never in front of its piece ══ */
function seeded(n){ let x = n * 9301 + 49297; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }
function plant(par, x, z, kind, pot, s){
  const p = new THREE.Group(); p.position.set(x, 0, z); p.scale.setScalar(s || 1); par.add(p);
  O8(p, .3, .22, .5, fm(pot), 0, 0, 0); O8(p, .33, .33, .07, fm(pot, 't'), 0, .48, 0); O8(p, .27, .27, .02, fm('wood', 't'), 0, .5, 0);
  if (kind === 0){
    [[0, .9, 0, 0], [.1, 1.2, .25, 1], [-.1, 1.05, -.22, 2], [.05, .8, -.4, 3], [-.06, 1.3, .1, 4], [.13, .95, .5, 5]].forEach(b => {
      K(p, .12, b[1], .05, fm(b[3] % 3 === 1 ? 'grass' : 'leaf', b[3] % 2 ? 'f' : 'm'), b[0], .5, b[0] * .5, { rz: b[2] * .5, ry: b[3] * .9, r: .02 });
    });
  } else if (kind === 1){
    [[0, 1.02, 0, .42, 'm'], [.22, .86, .12, .3, 'f'], [-.2, .9, -.1, .32, 't'], [0, 1.36, 0, .26, 'f']].forEach(q => {
      const m = mesh(p, new THREE.IcosahedronGeometry(q[3], 0), fm('leaf', q[4]), q[0], q[1], q[2]); m.rotation.set(q[0] * 3, q[1], q[2]);
    });
  } else {
    O8(p, .05, .07, 1.0, fm('wood', 't'), 0, .5, 0);
    [[1.55, .5, .7, 'm'], [1.95, .4, .56, 'f'], [2.3, .28, .4, 'm']].forEach(c => { const m = new THREE.Mesh(new THREE.ConeGeometry(c[1], c[2], 8), fm('leaf', c[3])); m.position.y = c[0]; m.castShadow = true; p.add(m); });
  }
  return p;
}
function framed(par, x, y, z, ry, tex, w, h, fam){
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; par.add(g);
  K(g, w + .14, h + .14, .07, fm(fam), 0, -(h + .14) / 2, .035, { r: .025 });
  plane(g, w, h, decal(tex), 0, 0, .075);
  return g;
}
function floorLamp(par, x, z, shade){
  const l = new THREE.Group(); l.position.set(x, 0, z); par.add(l);
  O8(l, .26, .3, .06, fm('ink', 't'), 0, 0, 0); O8(l, .03, .03, 1.75, fm('ink'), 0, .06, 0);
  O8(l, .2, .34, .4, fm(shade), 0, 1.72, 0);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(.3, 16), flat(FAM.lamp)); glow.rotation.x = Math.PI / 2; glow.position.y = 1.73; l.add(glow);
}
/* static dressing is merged per material, so a furnished room costs a handful of draw calls */
const _inv = new THREE.Matrix4(), _rel = new THREE.Matrix4();
function mergeStatic(D){
  D.updateMatrixWorld(true); _inv.copy(D.matrixWorld).invert();
  const groups = new Map(), drop = [];
  D.traverse(o => {
    if (!o.isMesh || o.material.map || o.material.transparent) return;
    _rel.multiplyMatrices(_inv, o.matrixWorld);
    let g = o.geometry.clone().applyMatrix4(_rel); if (g.index) g = g.toNonIndexed();
    const k = o.material.uuid; if (!groups.has(k)) groups.set(k, { m: o.material, pos: [], nor: [] });
    const e = groups.get(k); e.pos.push(g.attributes.position.array); e.nor.push(g.attributes.normal.array); drop.push(o);
  });
  drop.forEach(o => o.parent.remove(o));
  const cat = list => { const n = list.reduce((a, b) => a + b.length, 0), out = new Float32Array(n); let off = 0; list.forEach(a => { out.set(a, off); off += a.length; }); return out; };
  groups.forEach(e => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(cat(e.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cat(e.nor), 3));
    const m = new THREE.Mesh(g, e.m); m.castShadow = m.receiveShadow = true; D.add(m);
  });
}
function dressRoom(i){
  const rm = ROOMS[i], th = THEME[rm.side], hw = rm.w / 2 - WT / 2, dep = CELL - WT;
  const D = new THREE.Group(); D.position.copy(rm.f).addScaledVector(rm.n, WT / 2); D.rotation.y = rm.ry; world.add(D);
  D.updateMatrixWorld(true);
  const dx = D.worldToLocal(V3(rm.door.x, 0, rm.door.z)).x;
  /* la plinthe fait tout le tour de la pièce */
  const sk = fm(th.plinthe);
  K(D, 2 * hw, .2, .06, sk, 0, 0, .03, { r: .01 });
  [-1, 1].forEach(s => K(D, .06, .2, dep, sk, s * (hw - .03), 0, dep / 2, { r: .01 }));
  [[-hw, dx - DW / 2 - .4], [dx + DW / 2 + .4, hw]].forEach(sp => { if (sp[1] - sp[0] > .1) K(D, sp[1] - sp[0], .2, .06, sk, (sp[0] + sp[1]) / 2, 0, dep - .03, { r: .01 }); });
  plant(D, -hw + .6, .6, i % 3, th.pot, 1.05);
  plant(D, hw - .6, .6, (i + 1) % 3, th.pot, .92);
  /* la porte vers la pièce suivante s'ouvre dans un mur de côté : rien devant elle */
  const so = DOORS[i + 1] ? D.worldToLocal(V3(DOORS[i + 1].x, 0, DOORS[i + 1].z)) : null;
  const libre = (s, z, l) => !so || Math.sign(so.x) !== s || Math.abs(so.z - z) > DW / 2 + .5 + l / 2;
  /* de vraies captures du projet, encadrées sur les murs de côté */
  (th.cadres || []).forEach((c, k) => { const s = k < 2 ? -1 : 1, tel = /^(fiche|tel|calendrier|seance|rapport|dacFiche|luchTel2)$/.test(c), w = tel ? 1.15 : 2.5, h = tel ? 2.0 : 1.56;
    if (libre(s, 2.5 + (k % 2) * 2.9, w)) framed(D, s * (hw - .02), 3.5, 2.5 + (k % 2) * 2.9, -s * Math.PI / 2, imageTex(c, tel ? 400 : 800, tel ? 696 : 500), w, h, 'ink'); });
  floorLamp(D, (so && so.x > 0 ? -1 : 1) * (hw - .6), 7.6, th.lampe);
  if (rm.side === 'ressort') [1.9, 2.75].forEach((z, k) => { for (let d = 0; d < 3; d++) haltere(D, -hw + .55, d * .36, z + .04 * d, 1.1, Math.PI / 2 + k * .1); });
  if (rm.side === 'dac') [0, 1, 2].forEach(k => K(D, .9 - k * .2, .3, .9 - k * .2, fm('pierre', k % 2 ? 'f' : 'm'), -hw + .7, k * .3, 2.1, { r: .03 }));
  if (rm.side === 'luch') [[.9, 0, 1.0], [.7, .45, .75]].forEach((q, k) => { K(D, .7, .42, q[0], fm(k ? 'rouille' : 'camel'), -hw + .6, q[1], 2.2, { r: .04 }); [-.2, .2].forEach(z => K(D, .72, .43, .06, fm('wood', 't'), -hw + .6, q[1], 2.2 + z, { r: .008 })); });
  if (rm.side === 'innov'){
    /* les caisses du régisseur, le long du mur */
    [[-hw + .62, 2.1, 1.0, .8, .9], [-hw + .62, 3.25, .9, .6, .8], [-hw + .6, 2.15, .7, .5, .6, .8]].forEach(c => {
      const y = c[5] || 0; K(D, c[4], c[3], c[2], fm('ink'), c[0], y, c[1], { r: .03 });
      [-1, 1].forEach(s => { K(D, c[4] + .03, .05, c[2] + .03, fm('steel'), c[0], y + (s < 0 ? .02 : c[3] - .07), c[1], { r: .008 }); });
      K(D, .02, .16, .3, fm('jaune'), c[0] + c[4] / 2 + .01, y + c[3] / 2 - .08, c[1], { r: .006 });
    });
  }
  mergeStatic(D);
  return D;
}

/* ══ atmosphere: a gallery beam over every piece, and the air of each half ══ */
function gradTex(stops, w, h, radial){
  const [c, g] = makeCanvas(w, h);
  const gr = radial ? g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2) : g.createLinearGradient(0, h, 0, 0);
  stops.forEach(st => gr.addColorStop(st[0], st[1])); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  return texFrom(c);
}
const BEAMS = [];
function buildAtmosphere(){
  const beamTex = gradTex([[0, 'rgba(255,255,255,0)'], [.55, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,.9)']], 4, 256);
  const poolTex = gradTex([[0, 'rgba(255,255,255,.9)'], [.45, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']], 256, 256, true);
  const aoTex = gradTex([[0, 'rgba(0,0,0,.55)'], [.55, 'rgba(0,0,0,.22)'], [1, 'rgba(0,0,0,0)']], 256, 256, true);
  PIECE.forEach((g, i) => {
    const p = new THREE.Vector3(); g.getWorldPosition(p); const tint = lin(THEME[ROOMS[i].side].lum[0]);
    const h = RH - .4, beam = new THREE.Mesh(new THREE.ConeGeometry(2.5, h, 48, 1, true),
      new THREE.MeshBasicMaterial({ map: beamTex, color: tint, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    beam.position.set(p.x, h / 2, p.z); world.add(beam); BEAMS.push(beam);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), new THREE.MeshBasicMaterial({ map: poolTex, color: tint, transparent: true, opacity: .38, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(p.x, .012, p.z); world.add(pool);
    /* a soft contact shadow, so every piece sits down on the floor */
    const bb = new THREE.Box3().setFromObject(g), sz = new THREE.Vector3(); bb.getSize(sz);
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    ao.rotation.x = -Math.PI / 2; ao.scale.set(Math.min(sz.x, 9) * 1.25, Math.min(sz.z, 6) * 1.35, 1); ao.position.set((bb.min.x + bb.max.x) / 2, .014, (bb.min.z + bb.max.z) / 2); world.add(ao);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.16, .26, .22, 12), fm('ink').clone()); lamp.position.set(p.x, RH - .11, p.z); world.add(lamp);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(.2, 16), flat(0xFFFFFF)); lens.rotation.x = Math.PI / 2; lens.position.set(p.x, RH - .23, p.z); world.add(lens);
    ceilMats.push(lamp.material);
  });
}

/* ── one invisible box per room's piece answers the pointer ── */
const RING = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.5, 64), new THREE.MeshBasicMaterial({ color: lin(C.bleu), transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
RING.rotation.x = -Math.PI / 2; RING.visible = false; world.add(RING);
const PIECE = [], HITS = [];
function buildHits(){
  PIECE.forEach((g, i) => {
    const bb = new THREE.Box3().setFromObject(g), sz = new THREE.Vector3(), c = new THREE.Vector3();
    bb.getSize(sz); bb.getCenter(c);
    const m = new THREE.Mesh(boxGeo(Math.max(sz.x, .5), Math.max(sz.y, .5), Math.max(sz.z, .5)), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.copy(c); m.userData.st = i; world.add(m); HITS.push(m);
  });
}

let hemi = null, spot = null;
function buildLights(){
  hemi = new THREE.HemisphereLight(0xffffff, 0xCFCBC4, .44); scene.add(hemi);
  keyLight = new THREE.DirectionalLight(0xFFF8EE, .42);
  keyLight.position.set(5, 14, 7); scene.add(keyLight.target);
  if (!LOW){
    /* the shadow box follows the camera, so it stays sharp and never shimmers */
    keyLight.castShadow = true; keyLight.shadow.mapSize.set(1536, 1536);
    const s = keyLight.shadow.camera; s.left = -13; s.right = 13; s.top = 13; s.bottom = -13; s.near = 1; s.far = 50;
    keyLight.shadow.bias = -.0004; keyLight.shadow.normalBias = .04; keyLight.shadow.radius = 3;
  }
  scene.add(keyLight);
  /* a gallery spot over the room you are in: it pools light on the piece and lets the corners fall away */
  spot = new THREE.SpotLight(0xFFF4E6, LOW ? .7 : .85, 0, .62, .75, 1);
  spot.position.set(0, RH - .2, -HALL_D / 2); spot.target.position.set(0, 0, -HALL_D / 2); scene.add(spot.target);
  if (!LOW){ spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0006; spot.shadow.normalBias = .03; spot.shadow.radius = 4; spot.shadow.camera.near = 1; spot.shadow.camera.far = RH + 2; }
  scene.add(spot);
}
const _sp = new THREE.Vector3(), _hc = new THREE.Color(), _gc = new THREE.Color();
function steerLights(here, dt){
  if (!spot) return;
  const side = here >= 0 ? ROOMS[here].side : 'hall';
  if (here >= 0) PIECE[here].getWorldPosition(_sp); else _sp.set(0, 0, -HALL_D / 2);
  const k = 1 - Math.exp(-(dt || .016) * 3.2);
  spot.target.position.lerp(_sp, k); spot.position.set(spot.target.position.x, RH - .25, spot.target.position.z + .6);
  const H = THEME[side === 'hall' ? 'both' : side].lum;
  spot.color.lerp(_hc.set(H[0]).convertSRGBToLinear(), k);
  hemi.color.lerp(_hc.set(H[1]).convertSRGBToLinear(), k); hemi.groundColor.lerp(_gc.set(H[2]).convertSRGBToLinear(), k);
  hemi.intensity += (H[3] - hemi.intensity) * k;
}

/* ══ the lanes in 3D ════════════════════════════════════════ */
const laneEls = [$('#laneL'), $('#laneR')];
const flatBox = $('#flat');
/* each panel opens on half of the name, then one project per frame */
[['laneL', 'Romain', 'développeur full-stack'], ['laneR', 'Rascle', 'de la base de données au pixel']].forEach(d => {
  const el = $('#' + d[0]), strip = $('.strip', el);
  const intro = document.createElement('div'); intro.className = 'lc lc-intro'; intro.setAttribute('aria-hidden', 'true');
  intro.innerHTML = '<div class="intro-name">' + d[1] + '</div><div class="intro-line"><span>' + d[2] + '</span><span>Défilez ↓</span></div>';
  strip.prepend(intro);
  const cnt = document.createElement('span'); cnt.className = 'lane-count'; cnt.textContent = '00 / 04';
  $('.lane-h', el).appendChild(cnt);
});
const lanes = laneEls.map((el, k) => {
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending, side: THREE.DoubleSide }));
  return { el, o: null, hole, strip: $('.strip', el), head: $('.lane-h', el), count: $('.lane-count', el), side: k === 0 ? -1 : 1, headH: 0, cards: [], n: 1, ch: 0, idx: -1 };
});
/* In the opening the lanes are flat, ordinary HTML over the canvas: text is drawn once and only
   slides. When the merge starts they hand over to CSS3D at exactly the same place, so the switch
   can't be seen. A fresh CSS3DObject each time keeps the renderer's style cache honest. */
let isFlat = null;
function setFlat(on){
  if (on === isFlat) return; isFlat = on;
  lanes.forEach(L => {
    if (on){
      if (L.o){ L.o.remove(L.hole); scene.remove(L.o); L.o = null; }
      L.el.style.transform = ''; L.el.style.display = '';
      flatBox.appendChild(L.el); placeFlat(L);
    } else {
      L.el.style.left = L.el.style.top = '';
      L.cards.forEach(c => { c.el.style.transform = ''; c.el.style.opacity = ''; c.d = null; });
      L.o = new THREE.CSS3DObject(L.el); L.o.add(L.hole); scene.add(L.o);
    }
  });
  body.classList.toggle('flat', on);
}
function laneTop(L){ return STACK ? (L.side < 0 ? TOPBAR : TOPBAR + laneH + INSET) : INSET; }
function placeFlat(L){
  L.el.style.position = 'absolute'; L.el.style.top = laneTop(L) + 'px';
  L.el.style.left = (STACK || L.side < 0 ? INSET : VW / 2 + seamPx / 2) + 'px';
}
/* a rounded rectangle, in the lane's own pixels, for the hole the canvas cuts */
function roundRectGeo(w, h, r){
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ShapeGeometry(s, 8);
}
const Y0 = 3.3, ZL = .6, DIST = 7;
/* the pale ground behind the two panels lives in the scene, just behind them, and fades as the doors open */
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: lin(0xE4E1DA), transparent: true, depthWrite: false }));
backdrop.position.set(0, Y0, ZL - .03); scene.add(backdrop);
let VW = innerWidth, VH = innerHeight, seamPx = 0, laneW = 0, laneH = 0, INSET = 13, RAD = 34, TOPBAR = 0, STACK = false, sScreen = 1, sWall = 1;
let pTarget = 0, pNow = 0, lastHere = -2, lastPhase = '';
function layout(){
  VW = innerWidth; VH = innerHeight;
  /* the seam is the small part of a golden cut of the screen's middle */
  /* two rounded panels with a narrow seam between them: 89 px, a Fibonacci step */
  /* on a phone the halves stack: Engineer above, Creator below, each the full width */
  STACK = VW < 760;
  body.classList.toggle('stack', STACK);
  INSET = STACK ? 8 : 13; RAD = STACK ? 21 : 34; TOPBAR = STACK ? 58 : 0;
  seamPx = STACK ? 0 : 89;
  if (STACK){ laneW = VW - 2 * INSET; laneH = Math.round((VH - TOPBAR - 2 * INSET) / 2); }
  else { laneW = Math.round((VW - seamPx) / 2 - INSET); laneH = VH - 2 * INSET; }
  document.documentElement.style.setProperty('--seam', seamPx + 'px');
  sScreen = 2 * DIST * Math.tan(FOV * Math.PI / 360) / VH;
  sWall = STACK ? Math.min(7.4 / laneH, 20 / laneW) : Math.min(6.2 / laneH, 7.4 / laneW);
  lanes.forEach(L => {
    L.el.style.width = laneW + 'px'; L.el.style.height = laneH + 'px';
    L.el.classList.remove('wide');
    L.el.classList.toggle('thin', laneW < 300);
    L.hole.geometry.dispose(); L.hole.geometry = roundRectGeo(laneW, laneH, RAD);
    L.headH = L.head.offsetHeight;
    L.ch = laneH - L.headH;
    L.step = STACK ? laneW : L.ch;
    L.el.style.setProperty('--hh', L.headH + 'px');
    L.el.style.setProperty('--ch', L.ch + 'px');
    L.el.style.setProperty('--cw', laneW + 'px');
    L.strip.style.top = L.headH + 'px'; L.strip.style.paddingTop = '0px';
    L.cards = $$('.lc', L.el).map(el => ({ el, big: $('.po-big, .po-stack, .term-bits, .intro-name', el) || { style: {} }, pos: STACK ? el.offsetLeft : el.offsetTop, py: null, d: null }));
    L.n = L.cards.length;
    if (isFlat) placeFlat(L);
  });
  camera.aspect = VW / VH; camera.updateProjectionMatrix();
  renderer.setSize(VW, VH, false); css.setSize(VW, VH);
  const keep = pTarget;
  $('#scroller').style.height = Math.round((TOTAL / 100 + 1) * VH) + 'px';
  scrollTo(0, keep / 100 * VH);
}
const _up = V3(0, 1, 0);
const HINGE_X = HALF - WT / 2 - .05;
const _ax = V3(1, 0, 0);
function placeLanes(t){
  /* t: 0 = flat across the screen, 1 = open against the hall's side walls */
  const a = ease(clamp(t, 0, 1));
  if (STACK){
    /* stacked: the top panel swings up to the ceiling, the bottom one down to the floor */
    lanes.forEach(L => {
      if (!L.o) return;
      const s = lerp(sScreen, sWall, a), top = L.side < 0;
      const yc = Y0 + (VH / 2 - (laneTop(L) + laneH / 2)) * sScreen;
      const hy0 = yc + (top ? 1 : -1) * laneH / 2 * sScreen;
      const hy = lerp(hy0, top ? RH - .12 : .03, a), hz = lerp(ZL, -.3, a);
      const th = (top ? 1 : -1) * a * Math.PI / 2, v = (top ? -1 : 1) * laneH / 2 * s;
      L.o.position.set(0, hy + v * Math.cos(th), hz + v * Math.sin(th));
      L.o.quaternion.setFromAxisAngle(_ax, th);
      L.o.scale.setScalar(s);
    });
    return;
  }
  lanes.forEach(L => {
    if (!L.o) return;
    const s = lerp(sScreen, sWall, a);
    /* the hinge starts on the panel's outer edge, exactly where the flat panel sat */
    const hx = lerp(L.side * (seamPx / 2 + laneW) * sScreen, L.side * HINGE_X, a);
    const hy = lerp(Y0, .4 + laneH * sWall / 2, a), hz = lerp(ZL, -.3, a);
    const th = -L.side * a * Math.PI / 2;
    const off = -L.side * laneW / 2 * s;
    L.o.position.set(hx + off * Math.cos(th), hy, hz - off * Math.sin(th));
    L.o.quaternion.setFromAxisAngle(_up, th);
    L.o.scale.setScalar(s);
  });
}

/* ══ camera poses ═══════════════════════════════════════════ */
const DOOR = { pos: V3(0, Y0, ZL + DIST), look: V3(0, Y0, ZL - 20) };
const HALLP = { pos: V3(0, 4.2, 9), look: V3(-.4, 3.1, -HALL_D), u: 0, v: 0 };
let REVEAL = { pos: V3(0, 52, 24), look: V3(0, -2, -23) };
/* the golden line: a piece sits 0.118 of the width right of centre, the card fills the 38.2% on the left */
const GOLD_U = 2 * (PHI - 1) - 1;   // 0.236
function stationPose(i){
  const rm = ROOMS[i], g = PIECE[i], d = rm.door;
  const pos = V3(d.x, 3.0, d.z).addScaledVector(rm.nin, 2.0);
  const look = rm.f.clone().addScaledVector(rm.n, g.userData.dist * .6);
  look.y = i === LAST ? 3.2 : 2.7;
  if (i === LAST) pos.x = rm.door.x + 2.5;
  return { pos, look, u: GOLD_U, v: 0 };
}
let POSES = [], LEGS = [];
function buildPoses(){
  const narrow = VW < 760;
  /* sur téléphone, le hall se resserre autour de la première porte et du titre */
  HALLP.pos.x = narrow ? -3.9 : 0; HALLP.look.x = narrow ? -3.9 : -.4; HALLP.pos.z = narrow ? 11 : 7.2;
  if (HALLWORD){ HALLWORD.scale.setScalar(narrow ? .5 : 1); HALLWORD.position.x = narrow ? -2.1 : 3.4; HALLWORD.position.y = narrow ? 3.4 : 3.9; }
  /* on a phone the camera looks down from high up, where the pendants would hang in front of the set */
  PENDANTS.forEach(m => { m.visible = !narrow; });
  STAMPS.forEach(m => { const u = m.userData, q = narrow ? u.narrow : u.wide; u.grp.position.x = q.x; u.grp.position.y = q.y; u.grp.rotation.z = q.z; u.grp.scale.setScalar(narrow ? .9 : 1); });
  POSES = [HALLP].concat(STATIONS.map((s, i) => {
    const p = stationPose(i);
    /* on a phone the room is seen as a diorama: high in the doorway, looking down on the whole set */
    if (narrow){
      const rm = ROOMS[i], c = rm.f.clone().addScaledVector(rm.n, PIECE[i].userData.dist);
      /* stand back just far enough for the set's width to fill the frame, never past the door */
      const sz = new THREE.Box3().setFromObject(PIECE[i]).getSize(V3(0, 0, 0)), wide = Math.abs(rm.n.x) > .5 ? sz.z : sz.x;
      const tHh = Math.tan(66 * Math.PI / 360) * VW / VH, room = Math.abs((rm.door.x - c.x) * rm.n.x + (rm.door.z - c.z) * rm.n.z) - .3;
      const d = clamp(wide * .56 / tHh, 5.2, room);
      p.pos = c.clone().addScaledVector(rm.n, d); p.pos.y = 1.4 + d * .42;
      p.look = V3(c.x, i === LAST ? 3.5 : PIECE[i].userData.wall ? 2.3 : 1.1, c.z);
      p.u = 0; p.v = .08;
    }
    return p;
  }));
  /* every walk goes through a door: a curve from pose to pose that passes the door's middle */
  LEGS = STATIONS.map((s, i) => {
    const A = POSES[i].pos, Bp = POSES[i + 1].pos, Dp = V3(DOORS[i].x, 3.0, DOORS[i].z);
    return { C: Dp.clone().multiplyScalar(2).sub(A.clone().add(Bp).multiplyScalar(.5)) };
  });
  const k = clamp(1.25 / (VW / VH), .8, 2.4);
  REVEAL = { pos: V3(0, 34 + 13 * k, 4 + 5 * k), look: V3(0, 0, -22) };
}
const tmpPos = V3(0, 0, 0), tmpLook = V3(0, 0, 0), tan = V3(0, 0, 0), _t = V3(0, 0, 0);
function applyPose(pos, look, u, v){
  camera.position.copy(pos);
  camera.lookAt(look);
  const tH = Math.tan(camera.fov * Math.PI / 360);
  if (u) camera.rotateY(Math.atan(u * tH * camera.aspect));
  if (v) camera.rotateX(-Math.atan(v * tH));
}

/* ══ the director: scroll in, everything out ════════════════ */
function readScroll(){ pTarget = clamp(scrollY / VH * 100, 0, TOTAL); }
/* the wheel glides: each notch moves a target, and the page eases to it */
let sTarget = 0, sCur = 0, gliding = false, ownScroll = false;
const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
addEventListener('wheel', e => {
  if (e.ctrlKey || openLayer || REDUCED || body.classList.contains('booting')) return;
  e.preventDefault();
  if (!gliding) sTarget = sCur = scrollY;
  sTarget = clamp(sTarget + (e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY), 0, maxScroll());
  gliding = true;
}, { passive: false });
function glide(dt){
  if (!gliding) return;
  sCur += (sTarget - sCur) * (1 - Math.exp(-dt * 7));
  if (Math.abs(sTarget - sCur) < .5){ sCur = sTarget; gliding = false; }
  ownScroll = true; scrollTo(0, sCur);
}
addEventListener('scroll', () => { readScroll(); if (!ownScroll){ gliding = false; } ownScroll = false; }, { passive: true });
['touchstart', 'keydown', 'mousedown'].forEach(ev => addEventListener(ev, () => { if (ev !== 'keydown') gliding = false; }, { passive: true }));

const seamCard = $('#seamCard'), seamV = $('#seamV'), mergeCap = $('#mergeCap'), tkFill = $('#tkFill');
const capA = $('span', mergeCap), capB = $('b', mergeCap), wipeBox = $('#wipe');
const WT_TILES = [];
(function(){
  const cols = innerWidth < 760 ? 6 : 14, rows = innerWidth < 760 ? 12 : 8;
  wipeBox.innerHTML = '';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++){
    const el = document.createElement('i'), kind = (x + y) % 3;
    el.className = kind === 0 ? 'e' : kind === 1 ? 'c' : 'p';
    if (kind === 0) el.textContent = Math.random() > .5 ? '1' : '0';
    el.style.cssText = 'left:' + (x / cols * 100) + '%;top:' + (y / rows * 100) + '%;width:' + (100 / cols + .05) + '%;height:' + (100 / rows + .05) + '%';
    wipeBox.appendChild(el); WT_TILES.push({ el, u: (x + .5) / cols * .8 + Math.random() * .2, s: -1 });
  }
})();
let lastP = 0, lastT = 0, skew = 0;
function phaseOf(p){ return p < ACT1 ? 'act1' : p < HALL_AT ? 'merge' : 'room'; }
function hereOf(p){
  if (p < HALL_AT - 25) return -2;
  const k = (p - HALL_AT) / STEP, r = Math.round(k), d = Math.abs(k - r);
  /* hysteresis: the card stays while you hover near a room, so it never blinks */
  if (d < .2 || (d < .3 && lastHere === r - 1)) return r - 1;
  return -3;                                          // -1 hall, -3 walking
}

function direct(p, t){
  const ph = phaseOf(p);
  if (ph !== lastPhase){
    body.classList.toggle('act1', ph === 'act1'); body.classList.toggle('merge', ph === 'merge'); body.classList.toggle('room', ph === 'room');
    if (ph === 'merge' && lastPhase === 'act1')
    lastPhase = ph;
  }
  /* scroll speed drives the lean of the lanes */
  const dt = Math.max(.001, t - lastT), vel = (p - lastP) / dt; lastP = p; lastT = t;
  const k = 1 - Math.exp(-dt * 9);
  skew += ((REDUCED ? 0 : clamp(vel * .006, -2.5, 2.5)) - skew) * k;

  /* Act I: the strips run in opposite directions and lean with the scroll */
  const t1 = clamp(p / ACT1, 0, 1);
  if (p < HALL_AT + STEP * .6) lanes.forEach((L, n) => {
    /* each frame holds, then glides to the next: a dwell on every project */
    const steps = Math.max(1, L.n - 1), u = t1 * steps, k0 = Math.min(steps - 1, Math.floor(u));
    const st = (k0 + ease(smooth(.3, .82, u - k0))) / steps;
    const travel = steps * L.step;
    const y = n === 0 ? -st * travel : -(1 - st) * travel;
    const idx = Math.round(st * steps);
    if (idx !== L.idx){ L.idx = idx; L.count.innerHTML = n === 0 ? '[<i class="roll">' + String(idx).padStart(2, '0') + '</i>/' + String(steps).padStart(2, '0') + ']'
      : '<i class="roll">' + String(idx).padStart(2, '0') + '</i> / ' + String(steps).padStart(2, '0'); }
    L.strip.style.transform = STACK ? 'translate3d(' + y.toFixed(1) + 'px,0,0)'
      : 'translate3d(0,' + y.toFixed(1) + 'px,0) skewY(' + ((n ? -1 : 1) * skew).toFixed(2) + 'deg)';
    if (REDUCED) return;
    /* the frame on show sits forward; the ones leaving and arriving recede, and their type drifts */
    L.cards.forEach(c => {
      const d = (c.pos + y) / L.step;
      if (Math.abs(d) > 1.6) return;
      const dq = Math.round(clamp(Math.abs(d), 0, 1) * 200) / 200;
      if (dq !== c.d){ c.d = dq; c.el.style.transform = 'scale(' + (1 - dq * .08).toFixed(3) + ')'; c.el.style.opacity = (1 - dq * .55).toFixed(3); }
      const py = clamp(d, -1, 1) * -14;
      if (c.py === null || Math.abs(py - c.py) > .05){ c.py = py; c.big.style.transform = STACK ? 'translate3d(' + py.toFixed(2) + '%,0,0)' : 'translate3d(0,' + py.toFixed(2) + '%,0)'; }
    });
  });
  const so = VW < 760 ? 1 - smooth(10, 45, p) : 1 - smooth(ACT1 * .1, ACT1 * .2, p);
  seamCard.style.opacity = 0; seamCard.style.visibility = 'hidden';
  const sv = 1 - smooth(ACT1 - 20, ACT1 + 15, p);
  seamV.style.opacity = sv.toFixed(3); seamV.style.visibility = sv < .02 ? 'hidden' : 'visible';
  const mc = smooth(ACT1 + MERGE * .4, ACT1 + MERGE * .5, p) * (1 - smooth(ACT1 + MERGE * .64, ACT1 + MERGE * .72, p));
  mergeCap.style.opacity = mc.toFixed(3);
  /* the two words slide in from opposite sides until they lock together */
  const lock = ease(smooth(ACT1 + MERGE * .36, ACT1 + MERGE * .52, p)), out = smooth(ACT1 + MERGE * .62, ACT1 + MERGE * .72, p);
  capA.style.transform = 'translateX(' + ((1 - lock) * -45).toFixed(2) + 'vw) skewX(' + ((1 - lock) * 12).toFixed(1) + 'deg) scale(' + (1 + out * .3).toFixed(3) + ')';
  capB.style.transform = 'translateX(' + ((1 - lock) * 45).toFixed(2) + 'vw) skewX(' + ((1 - lock) * -12).toFixed(1) + 'deg) scale(' + (1 + out * .3).toFixed(3) + ')';
  /* a red slash, then a black one, wipe across as the camera dives in */
  if (!REDUCED){
    const w1 = smooth(ACT1 + MERGE * .64, ACT1 + MERGE * .92, p), on = w1 > 0 && w1 < 1;
    wipeBox.style.visibility = on ? 'visible' : 'hidden';
    if (on){ const f = w1 * 1.7 - .35; WT_TILES.forEach(tl => { const a = f - tl.u, sc = Math.round(smooth(0, .12, a) * (1 - smooth(.2, .34, a)) * 50) / 50;
      if (sc !== tl.s){ tl.s = sc; tl.el.style.transform = 'scale(' + sc + ') rotate(' + ((1 - sc) * 45).toFixed(1) + 'deg)'; } }); }
  }

  /* Act II: doors open, the camera lifts out to the whole building, then drops into the hall */
  const tm = clamp((p - ACT1) / MERGE, 0, 1);
  setFlat(p <= ACT1);
  placeLanes(smooth(0, .36, tm));
  const bo = 1 - smooth(ACT1 - 25, ACT1 - 2, p);
  backdrop.material.opacity = bo; backdrop.visible = bo > .002;
  lanes.forEach(L => { if (L.o) L.o.visible = p < HALL_AT + STEP * .6 && !(STACK && L.side < 0 && tm > .42); });
  if (p < HALL_AT){
    const up = ease(smooth(.3, .58, tm)), down = ease(smooth(.7, 1, tm));
    tmpPos.lerpVectors(DOOR.pos, REVEAL.pos, up).lerp(HALLP.pos, down);
    tmpLook.lerpVectors(DOOR.look, REVEAL.look, up).lerp(HALLP.look, down);
    applyPose(tmpPos, tmpLook, 0, 0);
  } else {
    /* Act III: walk room to room, through each door, resting at every piece */
    const kk = clamp((p - HALL_AT) / STEP, 0, N), i = Math.min(N - 1, Math.floor(kk));
    const f = ease(smooth(.06, .94, kk - i));
    const A = POSES[i], Bp = POSES[i + 1], Cc = LEGS[i].C;
    const a = (1 - f) * (1 - f), b = 2 * (1 - f) * f, c = f * f;
    tmpPos.set(A.pos.x * a + Cc.x * b + Bp.pos.x * c, A.pos.y * a + Cc.y * b + Bp.pos.y * c, A.pos.z * a + Cc.z * b + Bp.pos.z * c);
    tan.copy(Cc).sub(A.pos).multiplyScalar(2 * (1 - f)).add(_t.copy(Bp.pos).sub(Cc).multiplyScalar(2 * f));
    const walking = Math.pow(Math.sin(Math.PI * f), 2);
    tmpLook.lerpVectors(A.look, Bp.look, f);
    if (tan.lengthSq() > 1e-6){ _t.copy(tan).normalize().multiplyScalar(6).add(tmpPos); _t.y = 2.6; tmpLook.lerp(_t, walking * .85); }
    applyPose(tmpPos, tmpLook, lerp(A.u, Bp.u, f) * (1 - walking), lerp(A.v, Bp.v, f) * (1 - walking));
    /* each room's word rises into place as you come through its door */
    WORDS.forEach((w, j) => {
      if (!w) return;
      if (w.pl.visible === STACK) w.pl.visible = !STACK;
      const ar = REDUCED ? 1 : ease(clamp(1.35 - Math.abs(kk - (j + 1)) * 1.6, 0, 1));
      if (Math.abs(ar - w.a) < .002) return; w.a = ar;
      w.pl.position.y = w.y - (1 - ar) * 1.4; w.pl.material.opacity = ar;
    });
  }

  if (HALLWORD) HALLWORD.material.opacity = STACK ? smooth(HALL_AT - 50, HALL_AT - 10, p) : 1;
  /* phones widen the lens once the halves are gone, so a whole set fits the narrow frame */
  const fovWant = STACK ? lerp(FOV, 66, smooth(HALL_AT + STEP * .6, HALL_AT + STEP, p)) : FOV;
  if (Math.abs(camera.fov - fovWant) > .01){ camera.fov = fovWant; camera.updateProjectionMatrix(); }
  /* the ceiling fades as the camera rises over the walls */
  const co = 1 - smooth(RH - .8, RH + 4, camera.position.y);
  const inside = camera.position.y < RH - .3; BEAMS.forEach(b => { b.visible = inside; });
  ceilMats.forEach(m => { const on = co > .001; m.opacity = co; if (m.visible !== on) m.visible = on; const tr = co < .999; if (m.transparent !== tr){ m.transparent = tr; m.needsUpdate = true; } });
  /* and the key light follows what you look at, so its shadows stay crisp */
  if (keyLight){
    camera.getWorldDirection(_dir);
    const fx = clamp(camera.position.x + _dir.x * 6, -HALF, HALF), fz = clamp(camera.position.z + _dir.z * 6, Z_BACK, 0);
    keyLight.target.position.set(fx, 0, fz); keyLight.position.set(fx + 5, 16, fz + 7);
  }

  const here = hereOf(p);
  if (here !== lastHere){ arrive(here); lastHere = here; }
  tkFill.style.width = (100 * p / TOTAL).toFixed(2) + '%';
}

/* ══ HUD ════════════════════════════════════════════════════ */
const obj = $('#obj');
function where(){
  const p = pNow;
  if (p < ACT1) return 'Deux moitiés';
  if (p < HALL_AT) return 'Full-stack';
  const h = hereOf(p);
  if (h === -1) return 'Le hall';
  if (h >= 0) return STATIONS[h].title;
  return 'En chemin';
}
function fillObj(s, i){
  obj.dataset.side = s.side;
  $('#objSide').textContent = SIDE_LABEL[s.side];
  $('#objN').textContent = i < 0 ? '00' : String(i + 1).padStart(2, '0');
  $('#objT').textContent = s.title;
  $('#objP').textContent = s.blurb;
  $('#objChips').innerHTML = s.chips.map(c => '<span>' + esc(c) + '</span>').join('');
  const act = $('#objAct'); act.innerHTML = '';
  const btn = (labelTxt, cls, attrs) => { const b = document.createElement(attrs && attrs.href ? 'a' : 'button'); b.className = 'btn btn-sm ' + (cls || ''); b.innerHTML = labelTxt;
    if (b.tagName === 'BUTTON') b.type = 'button'; Object.keys(attrs || {}).forEach(k => b.setAttribute(k, attrs[k])); act.appendChild(b); return b; };
  if (i < 0){ btn('Entrer ↓', 'btn-solid', { 'data-next': '' }); return; }
  if (first0(s)) btn(esc(first0(s).textContent), '', Object.assign({ href: first0(s).href }, first0(s).target ? { target: '_blank', rel: 'noopener' } : {}));
  btn(s.id === 'contact' ? 'Mon parcours' : 'Découvrir', 'btn-solid', { 'data-inspect': s.id });
}
const first0 = s => $('.st-go a', s.el);
function replayObj(){
  $$('.obj-chips span, .obj-act > *', obj).forEach((el, n) => el.style.setProperty('--i', n + 1));
  obj.classList.remove('enter'); void obj.offsetWidth; obj.classList.add('enter');
}
obj.addEventListener('click', e => { if (e.target.closest('[data-next]')) travel(posOf(0)); });
const railN = $('#railN'), railT = $('#railT');
function setRail(n, t){
  if (railN.textContent === n && railT.textContent === t) return;
  railN.textContent = n; railT.textContent = t;
  railN.classList.remove('roll'); void railN.offsetWidth; railN.classList.add('roll');
}
function arrive(here){
  $('#where').textContent = where();
  if (here >= 0) setRail(String(here + 1).padStart(2, '0'), STATIONS[here].title);
  else if (here === -1) setRail('00', 'Le hall');
  else if (here === -2) setRail('00', pNow < ACT1 ? 'Deux moitiés' : 'Full-stack');
  if (here === -2 || here === -3){ obj.classList.remove('show'); markHere(-9); return; }
  const s = here < 0 ? HALL : STATIONS[here];
  fillObj(s, here);
  const right = here >= 0 && POSES[here + 1].u < 0;
  obj.classList.toggle('right', right); obj.classList.toggle('left', !right);
  obj.classList.add('show'); replayObj();
  markHere(here);
  if (here >= 0){
    pop = { i: here, t0: clockT };
    if (!found.has(s.id)) discover(here);
  }
}
function discover(i){
  const s = STATIONS[i];
  found.add(s.id); store.set('visite-found', Array.from(found).join(','));
  renderPips();
}
function renderPips(){
  $$('#ticks button[data-i]').forEach(b => b.classList.toggle('found', found.has(STATIONS[+b.dataset.i].id)));
}
function markHere(i){ $$('#ticks button[data-i]').forEach(b => b.classList.toggle('here', +b.dataset.i === i)); }

function buildTrack(){
  const box = $('#ticks');
  STATIONS.forEach((s, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i;
    b.style.left = (100 * posOf(i) / TOTAL - (i === N - 1 ? 1.2 : 0)) + '%';
    b.setAttribute('aria-label', 'Aller à ' + s.title); b.dataset.t = s.title;
    b.addEventListener('click', () => travel(posOf(i)));
    box.appendChild(b);
  });
  renderPips();
}
function travel(p){ closeOverlay(); if (REDUCED){ scrollTo(0, p / 100 * VH); return; } if (!gliding) sCur = scrollY; sTarget = clamp(p / 100 * VH, 0, maxScroll()); gliding = true; }
function stepTo(dir){
  const p = pTarget;
  const next = dir > 0 ? KEYS.find(k => k > p + 2) : KEYS.slice().reverse().find(k => k < p - 2);
  if (next !== undefined) travel(next);
}
$('.player').addEventListener('click', e => { e.preventDefault(); travel(0); });

function openMenu(){
  const l = $('#menuL'); l.innerHTML = '';
  [{ title: 'Le début', side: 'both', p: 0 }, { title: 'Le hall', side: 'both', p: HALL_AT }].concat(STATIONS.map(s => ({ title: s.title, side: s.side, p: posOf(s.i), i: s.i }))).forEach((s, k) => {
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button';
    b.innerHTML = '<span class="n">' + String(k).padStart(2, '0') + '</span><span class="t">' + esc(s.title) + '</span><span class="s">' + (s.i >= 0 ? SIDE_LABEL[s.side] : '') + '</span>';
    b.addEventListener('click', () => travel(s.p));
    b.classList.add('side-' + s.side); li.style.setProperty('--i', k);
    if (s.i >= 0 && hereOf(pTarget) === s.i) b.classList.add('here');
    li.appendChild(b); l.appendChild(li);
  });
  openOverlay($('#menu'));
}
$('#foundBtn').addEventListener('click', openMenu);

function inspect(id){
  const s = STATIONS.find(x => x.id === id); if (!s) return;
  const bodyEl = $('#dosBody');
  bodyEl.innerHTML = s.el.innerHTML;
  const h = $('h2', bodyEl); if (h) h.id = 'dosT';
  $('#dosK').textContent = SIDE_LABEL[s.side] + ' · ' + String(s.i + 1).padStart(2, '0') + ' / ' + String(N).padStart(2, '0');
  openOverlay($('#dossier'));
  $('.dos-card').scrollTop = 0;
}

addEventListener('keydown', e => {
  if (e.key === 'Escape'){ closeOverlay(); return; }
  if (openLayer || (e.target.closest && e.target.closest('input,textarea'))) return;
  const k = e.key.toLowerCase();
  if (k === 'arrowright' || k === 'd'){ e.preventDefault(); stepTo(1); }
  else if (k === 'arrowleft' || k === 'a'){ e.preventDefault(); stepTo(-1); }
  else if (k === 'e'){ const h = hereOf(pTarget); if (h >= 0) inspect(STATIONS[h].id); }
  else if (k === 'm') openMenu();
  else if (+k >= 1 && +k <= N) travel(posOf(+k - 1));
});
const _dir = V3(0, 0, 0);

/* ══ the pointer, optional: hover rings, click walks or reads ══ */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const tip = $('#tip');
let hover = -1;
function hitAt(x, y){
  ndc.set(x / VW * 2 - 1, -(y / VH) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const h = ray.intersectObjects(HITS, false)[0];
  return h ? h.object.userData.st : -1;
}
/* a stamp under the pointer, but only from inside the last room */
function stampAt(x, y){
  if (!STAMPS.length || hereOf(pTarget) !== STATIONS.length - 1) return null;
  ndc.set(x / VW * 2 - 1, -(y / VH) * 2 + 1); ray.setFromCamera(ndc, camera);
  const h = ray.intersectObjects(STAMPS, false)[0]; return h ? h.object : null;
}
let hoverStamp = null;
function setStamp(m){ if (m === hoverStamp) return; if (hoverStamp) hoverStamp.userData.want = 1; hoverStamp = m; if (m) m.userData.want = 1.08; }
function overUI(t){ return !t || !t.closest || !!t.closest('#hud .obj,#hud .hud-top,#hud .track,.lane,.menu,.dossier,.arcade,#gate'); }
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' || openLayer || pNow < HALL_AT - 30 || overUI(e.target)){ setStamp(null); if (hover !== -1){ hover = -1; tip.hidden = true; } return; }
  const sm = stampAt(e.clientX, e.clientY); setStamp(sm);
  if (sm){ hover = -1; tip.innerHTML = 'Ouvrir ' + esc(sm.userData.name) + ' ↗'; tip.hidden = false; tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; return; }
  const i = hitAt(e.clientX, e.clientY);
  if (i !== hover){
    hover = i;
    if (i >= 0) tip.innerHTML = (hereOf(pTarget) === i ? 'Découvrir · ' : 'Aller à · ') + esc(STATIONS[i].title);
    tip.hidden = i < 0;
  }
  if (i >= 0){ tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; }
});
addEventListener('click', e => {
  if (openLayer || overUI(e.target) || pNow < HALL_AT - 30) return;
  if (e.target.closest('a,button')) return;
  const sm = stampAt(e.clientX, e.clientY);
  if (sm){ if (sm.userData.url.startsWith('mailto:')) location.href = sm.userData.url; else window.open(sm.userData.url, '_blank', 'noopener'); return; }
  const i = hitAt(e.clientX, e.clientY);
  if (i < 0) return;
  if (hereOf(pTarget) === i) inspect(STATIONS[i].id); else travel(posOf(i));
});
$$('.lc[data-go]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const s = STATIONS.find(x => x.id === a.dataset.go);
  if (s) travel(posOf(s.i));
}));

/* ══ the loop ═══════════════════════════════════════════════ */
let clockT = 0, lastNow = performance.now(), pop = null;
function frame(now){
  if (!running) return;
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - lastNow) / 1000); lastNow = now; clockT += dt;
  glide(dt);
  pNow = REDUCED ? pTarget : pNow + (pTarget - pNow) * (1 - Math.exp(-dt * 10));
  if (Math.abs(pTarget - pNow) < .01) pNow = pTarget;
  direct(pNow, clockT);
  steerLights(hereOf(pNow), dt);
  anim.forEach(f => f(clockT, dt));
  if (pop && PIECE[pop.i]){
    const age = clockT - pop.t0, sc = REDUCED ? 1 : 1 - .07 * Math.exp(-age * 5) * Math.cos(age * 11);
    PIECE[pop.i].scale.setScalar(sc); if (age > 2){ PIECE[pop.i].scale.setScalar(1); pop = null; }
  }
  if (hover >= 0){ const pp = PIECE[hover].position; RING.visible = true; RING.position.set(pp.x, .02, pp.z); }
  else RING.visible = false;
  renderer.render(scene, camera);
  css.render(scene, camera);
  if (Math.floor(clockT * 4) !== Math.floor((clockT - dt) * 4)) $('#where').textContent = where();
}

/* ══ boot ═══════════════════════════════════════════════════ */
let resizeT = 0, lastW = innerWidth, lastH = innerHeight;
addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 140) return;
    lastW = innerWidth; lastH = innerHeight;
    layout(); buildPoses();
  }, 160);
});
history.scrollRestoration = 'manual';
loadAll().then(() => {
  buildLights(); buildShell();
  const DECORS = { innov: buildInnov, ressort: buildRessort, dac: buildDac, luch: buildLuch, contact: buildContact };
  STATIONS.forEach((s, i) => { PIECE[i] = DECORS[s.id](i); });
  buildHits(); buildGates(); ROOMS.forEach((r, i) => dressRoom(i)); buildAtmosphere(); buildTrack();
  layout(); buildPoses();
  const want = location.hash.replace('#st-', '').replace('#', '');
  const s = STATIONS.find(x => x.id === want);
  if (s){ pTarget = pNow = posOf(s.i); scrollTo(0, pTarget / 100 * VH); }
  else { scrollTo(0, 0); readScroll(); pNow = pTarget; }
  loadedN = loadTotal; progress();
  running = true; requestAnimationFrame(frame);
  bonjour.then(start);
});
})();
