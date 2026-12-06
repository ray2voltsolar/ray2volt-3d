// Nandi Enclave site -- page logic (no framework), written for the client's reference design.
// Heavy parts load on demand: js/viewer3d.js (three.js + models) on "Open 3D model", js/pano.js on "Open 360° view",
// media/film.mp4 when the film dialog opens. Only plain #name hashes are used.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const nf = new Intl.NumberFormat('en-IN');
const nf1 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches;
const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
const mb = (b) => (b / 1048576).toFixed(b > 10485760 ? 0 : 1) + ' MB';
const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const state = { plots: [], byId: {}, plan: null, sel: null, viewer: null, viewerLoading: null, pano: null, view: 'overview' };
window.__ne = state; // for QA scripts

// ------------------------------------------------------------------ viewpoints (3D presets) and hero gallery
const VIEWS = [
  { id: 'overview', preset: 'aerial', name: 'Site overview', sub: 'Full layout', img: 'view_overview' },
  { id: 'arch', preset: 'arch', name: 'Entrance arch', sub: '40 ft main road', img: 'view_arch' },
  { id: 'main', preset: 'main', name: 'Main road', sub: 'Avenue trees & side drains', img: 'view_main' },
  { id: 'commercial', preset: 'commercial', name: 'Commercial frontage', sub: 'Highway-facing plots', img: 'view_commercial' },
  { id: 'park', preset: 'park', name: 'Garden park', sub: 'Lawns & walking track', img: 'view_park' },
  { id: 'apartment', preset: 'apartment', name: 'Plot 76 apartment', sub: 'Ground + 5 floors', img: 'view_apartment' },
  { id: 'plots', preset: 'plots', name: 'Plots', sub: 'Numbered layout', img: 'view_plots' },
];
const viewById = Object.fromEntries(VIEWS.map((v) => [v.id, v]));
const PHOTOS = [
  { src: 'media/hero.jpg', caption: 'Entrance arch', alt: 'The Nandi Enclave entrance arch opening onto the tree-lined 40 ft main road' },
  { src: 'media/view_commercial.jpg', caption: 'Commercial frontage', alt: 'Highway-facing commercial plots along the Srikalahasti – Nellore Road' },
  { src: 'media/view_park.jpg', caption: 'Garden park', alt: 'The garden park with lawns, trees and the walking track' },
  { src: 'media/view_apartment.jpg', caption: 'Plot 76 apartment', alt: 'The G+5 apartment on plot 76' },
  { src: 'media/view_overview.jpg', caption: 'Site overview', alt: 'Aerial view of the full Nandi Enclave layout' },
];
let photo = 0;
function changePhoto(d) {
  photo = (photo + d + PHOTOS.length) % PHOTOS.length;
  const p = PHOTOS[photo], img = $('#hero-img');
  img.src = p.src; img.alt = p.alt; $('#hero-caption').textContent = p.caption;
  const nxt = new Image(); nxt.src = PHOTOS[(photo + 1) % PHOTOS.length].src; // warm the next one
}
$('#hero-prev').addEventListener('click', () => changePhoto(-1));
$('#hero-next').addEventListener('click', () => changePhoto(1));

// ------------------------------------------------------------------ header: menu + active section
const nav = $('#site-nav'), menu = $('#menu-btn');
function menuState(open) {
  menu.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  menu.querySelector('use').setAttribute('href', open ? '#close' : '#menu'); nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => menuState(menu.getAttribute('aria-expanded') === 'false'));
for (const a of $$('a', nav)) a.addEventListener('click', () => menuState(false));
document.addEventListener('click', (e) => { if (!nav.contains(e.target) && !menu.contains(e.target)) menuState(false); });
const navLinks = $$('a', nav);
const SECTIONS = ['overview', 'explore', 'site-plan', 'look-around', 'neighbourhood'];
function currentSection() {
  const cur = SECTIONS.filter((id) => { const s = document.getElementById(id); return s && !s.hidden && s.getBoundingClientRect().top < innerHeight * 0.43; }).at(-1) || SECTIONS[0];
  for (const l of navLinks) { const a = l.hash === '#' + cur; l.classList.toggle('active', a); if (a) l.setAttribute('aria-current', 'location'); else l.removeAttribute('aria-current'); }
}
addEventListener('scroll', currentSection, { passive: true }); currentSection();
function goTo(id) { const s = document.getElementById(id); if (s && !s.hidden) s.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); }

// ------------------------------------------------------------------ toast + share dialog (copy link)
let toastTimer;
function toast(t) { $('#toast').textContent = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 2600); }
const shareDialog = $('#share-dialog');
function outside(e, d) { const b = d.getBoundingClientRect(); return e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom; }
$('#share').addEventListener('click', () => {
  const url = location.href.split('#')[0];
  $('#share-url').value = url; shareDialog.showModal(); $('#share-url').select();
});
$('#share-close').addEventListener('click', () => shareDialog.close());
shareDialog.addEventListener('click', (e) => { if (e.target === shareDialog && outside(e, shareDialog)) shareDialog.close(); });
$('#copy-link').addEventListener('click', async () => {
  const input = $('#share-url'); input.focus(); input.select();
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(input.value);
    else if (!document.execCommand('copy')) throw new Error('copy');
    shareDialog.close(); toast('Project link copied');
  } catch (e) {
    try { if (document.execCommand('copy')) { shareDialog.close(); toast('Project link copied'); return; } } catch (_) {}
    toast('Select and copy the project link above');
  }
});

// ------------------------------------------------------------------ film dialog (shown only if media/film.mp4 exists)
const filmDialog = $('#film-dialog'), player = $('#film-player');
let filmOK = false, filmBlob = null, prevHash = '';
(async () => {
  // data/film.json is written by tools/media_tools.py film (present:false until media/film.mp4 is dropped in);
  // checking it avoids probing a missing video. The HEAD check guards against a stale flag.
  try {
    const f = await getJSON('data/film.json');
    if (!f.present) return;
    const r = await fetch('media/film.mp4', { method: 'HEAD' });
    const len = +r.headers.get('content-length');
    if (!r.ok || (r.headers.get('content-type') || '').includes('text/html') || len === 0) return;
    filmOK = true; $('#hero-film').hidden = false;
    if (f.seconds) { const s = Math.round(f.seconds); $('#film-runtime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('#film-status').textContent = `Architectural walkthrough · ${s} seconds`; }
    else $('#film-runtime').hidden = true;
    if (location.hash === '#film') playFilm();
  } catch (e) { /* no film */ }
})();
async function prepareFilm() {
  if (!player.getAttribute('src')) {
    // the static host may not serve byte ranges; a local blob lets mobile players seek
    $('#film-status').textContent = 'Loading the film…';
    try {
      if (!filmBlob) {
        const res = await fetch('media/film.mp4'); if (!res.ok) throw new Error('film');
        filmBlob = URL.createObjectURL(new Blob([await res.arrayBuffer()], { type: 'video/mp4' }));
      }
      player.src = filmBlob;
    } catch (e) { player.src = 'media/film.mp4'; }
  }
  if (!filmDialog.open) return;
  $('#film-status').textContent = $('#film-status').dataset.txt || 'Architectural walkthrough';
  try { await player.play(); } catch (e) { $('#film-status').textContent = 'Tap play to watch the film.'; }
}
function playFilm() {
  if (!filmOK || filmDialog.open) return;
  setExpanded(null);
  prevHash = location.hash === '#film' ? '' : location.hash;
  history.replaceState(null, '', '#film');
  $('#film-status').dataset.txt = $('#film-status').textContent;
  if (!player.poster) player.poster = 'media/poster.jpg';
  filmDialog.showModal(); prepareFilm();
}
for (const a of $$('.film-trigger')) a.addEventListener('click', (e) => { e.preventDefault(); playFilm(); });
$('#film-close').addEventListener('click', () => filmDialog.close());
filmDialog.addEventListener('close', () => { player.pause(); if (location.hash === '#film') history.replaceState(null, '', location.pathname + location.search + prevHash); });
filmDialog.addEventListener('click', (e) => { if (e.target === filmDialog && outside(e, filmDialog)) filmDialog.close(); });
player.addEventListener('error', () => { $('#film-status').textContent = 'This device could not play the film.'; });

// ------------------------------------------------------------------ expanded stages (CSS full-window, like the reference)
let expanded = null;
function setExpanded(stage) {
  if (expanded && expanded !== stage) {
    const s = expanded; s.classList.remove('expanded'); s.setAttribute('role', 'region'); s.removeAttribute('aria-modal');
    const b = $('.stage-bottom button', s); b.querySelector('use').setAttribute('href', '#expand'); b.setAttribute('aria-label', 'Expand'); b.setAttribute('title', 'Expand');
  }
  expanded = stage || null;
  document.body.classList.toggle('lock', !!expanded);
  if (expanded) {
    expanded.classList.add('expanded'); expanded.setAttribute('role', 'dialog'); expanded.setAttribute('aria-modal', 'true');
    const b = $('.stage-bottom button', expanded); b.querySelector('use').setAttribute('href', '#close'); b.setAttribute('aria-label', 'Close expanded view'); b.setAttribute('title', 'Close expanded view');
    b.focus({ preventScroll: true });
  }
  setTimeout(() => { if (state.viewer) state.viewer.resize(); }, 50);
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { menuState(false); if (!card.hidden) { closeCard(); return; } if (expanded) { e.preventDefault(); setExpanded(null); } }
});

// ------------------------------------------------------------------ plot card (3D, plan and table share it)
const card = $('#card');
let cardFrom = null;
const USE_TXT = { residential: 'Residential plot', commercial: 'Commercial plot', apartment: 'Apartment plot · G+5' };
function openCard(p, from) {
  state.sel = p; cardFrom = from;
  if (!p) { card.hidden = true; markSel(null); return; }
  const u = $('#card-use'); u.className = 'pc-use ' + (p.use || 'residential'); u.lastElementChild.textContent = USE_TXT[p.use] || USE_TXT.residential;
  $('#card-h').textContent = 'Plot ' + p.label;
  $('#card-blk').textContent = p.block;
  $('#card-sqft').textContent = nf.format(p.area_sqft);
  $('#card-sqyd').textContent = nf1.format(p.area_sqyd);
  $('#card-ank').textContent = nf1.format(p.ankanams);
  $('#card-dims').textContent = p.dims_ft.kind === 'rect' ? p.dims_ft.text + ' (frontage × depth)' : p.dims_ft.text;
  $('#card-face').textContent = `${p.facing.text} · ${p.facing.direction}-facing`;
  const tags = $('#card-tags'); tags.textContent = '';
  const t = [];
  if (p.use === 'commercial') t.push('Highway frontage');
  if (p.facing.corner) t.push('Corner plot');
  if (p.park_side) t.push('Next to the park');
  if (p.facing.roads.includes('R40')) t.push('On the 40 ft road');
  for (const s of t) tags.appendChild(el('span', '', s));
  const dup = $('#card-dup'); dup.hidden = !p.note; dup.textContent = p.note || '';
  $('#card-3d').hidden = from === '3d';
  $('#card-plan').hidden = from === 'plan';
  card.hidden = false;
  markSel(p);
}
function closeCard() { openCard(null); if (state.viewer) state.viewer.select(null, false); }
$('#card-x').addEventListener('click', closeCard);
$('#card-plan').addEventListener('click', () => { const p = state.sel; setExpanded(null); goTo('site-plan'); setTimeout(() => focusPlanOn(p), reduceMotion ? 0 : 450); openCard(p, 'plan'); });
$('#card-3d').addEventListener('click', async () => {
  const p = state.sel; goTo('explore');
  const v = await loadViewer();
  if (v && p) { v.select(p, true); openCard(p, '3d'); }
});
function markSel(p) {
  $$('#plan .plot.sel').forEach((e) => e.classList.remove('sel'));
  $$('#plan text.on-dark').forEach((e) => e.classList.remove('on-dark'));
  $$('#plot-table tr.sel').forEach((e) => e.classList.remove('sel'));
  if (!p) return;
  const e = $(`#plan .plot[data-id="${CSS.escape(p.id)}"]`); if (e) e.classList.add('sel');
  const t = $(`#plan text[data-id="${CSS.escape(p.id)}"]`); if (t) t.classList.add('on-dark');
  const r = $(`#plot-table tr[data-id="${CSS.escape(p.id)}"]`); if (r) r.classList.add('sel');
}

// ------------------------------------------------------------------ interactive SVG site plan
const plan = $('#plan');
let vb = null, vb0 = null;
function setVB(v) { vb = v; plan.setAttribute('viewBox', v.map((x) => x.toFixed(2)).join(' ')); plan.classList.toggle('zoomed', v[2] < vb0[2] * 0.97); }
function buildPlan(P, plots) {
  plan.textContent = '';
  const pts = (a) => a.map(([x, y]) => x.toFixed(2) + ',' + (-y).toFixed(2)).join(' ');
  const g = svgEl('g', {}, plan);
  if (P.highway && P.highway[1]) {
    svgEl('polyline', { class: 'hw', points: pts(P.highway[1]), 'stroke-width': 9, stroke: '#d9dccd' }, g);
    svgEl('polyline', { class: 'hw', points: pts(P.highway[1]), 'stroke-width': 0.3, 'stroke-dasharray': '3 3', stroke: '#fbfbf5' }, g);
    const t = svgEl('text', { class: 'rlabel', 'font-size': 3.4, transform: 'translate(-75,8) rotate(-55)' }, g); t.textContent = 'SRIKALAHASTI – NELLORE ROAD';
  }
  for (const k in P.misc) svgEl('polygon', { class: 'res', points: pts(P.misc[k]) }, g);
  svgEl('polygon', { class: 'rd', points: pts(P.road_area) }, g);
  svgEl('polygon', { class: 'pk', points: pts(P.park) }, g);
  const pl = svgEl('g', {}, g);
  for (const p of plots) {
    const cls = 'plot' + (p.use === 'commercial' ? ' com' : p.use === 'apartment' ? ' apt' : '');
    const e = svgEl('polygon', { class: cls, points: pts(p.poly), 'data-id': p.id }, pl);
    svgEl('title', {}, e).textContent = `Plot ${p.label}${p.use === 'commercial' ? ' (commercial)' : ''}`;
  }
  svgEl('polygon', { class: 'wall', points: pts(P.boundary) }, g);
  const lab = svgEl('g', {}, g);
  for (const p of plots) {
    const s = Math.sqrt(p.area_sqft * 0.0929);
    const t = svgEl('text', { x: p.centroid[0], y: -p.centroid[1], 'font-size': Math.max(2.5, Math.min(4.0, s * 0.3)), 'font-weight': 600, 'data-id': p.id, class: p.use === 'apartment' ? 'on-dark' : '' }, lab);
    t.textContent = p.label;
    if (p.use === 'apartment') { const t2 = svgEl('text', { x: p.centroid[0], y: -p.centroid[1] + 5, 'font-size': 3, 'font-weight': 600, class: 'on-dark' }, lab); t2.textContent = 'G+5 Apartment'; }
  }
  for (const r of P.roads) {
    const ns = Math.abs(r.b[0] - r.a[0]) < 1;
    if (Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]) < 30) continue;
    const mx = ns ? r.a[0] : (r.a[0] + r.b[0]) / 2 + 22, my = ns ? (r.id === 'R40' ? -27 : -30) : r.a[1];
    const t = svgEl('text', { class: 'rlabel', x: mx, y: -my, 'font-size': 2.5, transform: ns ? `rotate(-90 ${mx} ${-my})` : '' }, lab);
    t.textContent = `${r.width_ft} FT ROAD`;
  }
  svgEl('text', { x: -38, y: 32, 'font-size': 4, 'font-weight': 700, fill: '#2f4f2b' }, lab).textContent = 'PARK';
  svgEl('text', { x: -38, y: 37, 'font-size': 2.7, fill: '#2f4f2b' }, lab).textContent = '50 cents';
  const ac = P.entrance.arch_centre;
  svgEl('rect', { x: ac[0] - 6.5, y: -ac[1] - 1.2, width: 13, height: 2.4, rx: 0.6, fill: '#18382a' }, lab);
  const ay = -ac[1] + 12; // along the 40 ft road, just inside the arch
  svgEl('text', { x: ac[0], y: ay, 'font-size': 2.6, 'font-weight': 700, fill: '#18382a', transform: `rotate(-90 ${ac[0]} ${ay})` }, lab).textContent = 'ENTRANCE ARCH';
  const sb = svgEl('g', { transform: 'translate(118,80)' }, lab);
  svgEl('rect', { x: 0, y: 0, width: 20, height: 0.9, fill: '#3d4b40' }, sb);
  svgEl('text', { x: 10, y: 3.6, 'font-size': 2.6 }, sb).textContent = '20 m';
  const xs = P.boundary.map((p) => p[0]), ys = P.boundary.map((p) => -p[1]);
  const m = 5;
  vb0 = [Math.min(...xs) - m, Math.min(...ys) - m - 4, Math.max(...xs) - Math.min(...xs) + 2 * m, Math.max(...ys) - Math.min(...ys) + 2 * m + 8];
  setVB(vb0.slice());
  plan.setAttribute('preserveAspectRatio', 'xMidYMid meet');
}
function svgPoint(cx, cy) {
  const r = plan.getBoundingClientRect();
  const s = Math.max(vb[2] / r.width, vb[3] / r.height);
  const ox = (r.width * s - vb[2]) / 2, oy = (r.height * s - vb[3]) / 2;
  return [vb[0] - ox + (cx - r.left) * s, vb[1] - oy + (cy - r.top) * s, s];
}
function zoomAt(k, cx, cy) {
  const [x, y] = svgPoint(cx, cy);
  let w = vb[2] / k, h = vb[3] / k;
  if (w > vb0[2] * 1.05) { setVB(vb0.slice()); return; }
  if (w < vb0[2] / 9) { const f = (vb0[2] / 9) / w; w *= f; h *= f; k = vb[2] / w; }
  setVB([x - (x - vb[0]) / k, y - (y - vb[1]) / k, w, h]);
}
function focusPlanOn(p) {
  if (!p || !vb0) return;
  const w = vb0[2] / 3, h = vb0[3] / 3;
  setVB([p.centroid[0] - w / 2, -p.centroid[1] - h / 2, w, h]);
}
(function planInput() {
  const ptrs = new Map(); let pan = null, pinch = null, tap = null;
  plan.addEventListener('pointerdown', (e) => {
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    tap = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), id: e.target.dataset ? e.target.dataset.id : null } : null;
    if (ptrs.size === 1 && (plan.classList.contains('zoomed') || e.pointerType === 'mouse')) pan = { x: e.clientX, y: e.clientY, vb: vb.slice() };
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), vb: vb.slice(), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; pan = null;
      try { plan.setPointerCapture(e.pointerId); } catch (_) {}
    }
  });
  plan.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptrs.size === 2) {
      e.preventDefault();
      const [a, b] = [...ptrs.values()];
      setVB(pinch.vb.slice()); zoomAt(Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, pinch.c[0], pinch.c[1]);
      return;
    }
    if (pan) {
      if (Math.hypot(e.clientX - pan.x, e.clientY - pan.y) > 4) { tap = null; try { plan.setPointerCapture(e.pointerId); } catch (_) {} }
      const r = plan.getBoundingClientRect(); const s = Math.max(pan.vb[2] / r.width, pan.vb[3] / r.height);
      setVB([pan.vb[0] - (e.clientX - pan.x) * s, pan.vb[1] - (e.clientY - pan.y) * s, pan.vb[2], pan.vb[3]]);
    }
  });
  const end = (e) => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (ptrs.size === 0) {
      pan = null;
      if (tap && performance.now() - tap.t < 500 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10) {
        const p = tap.id && state.byId[tap.id];
        if (p) openCard(p, 'plan'); else if (!card.hidden && cardFrom === 'plan') closeCard();
      }
      tap = null;
    }
  };
  plan.addEventListener('pointerup', end); plan.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); pan = pinch = tap = null; });
  plan.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY); }, { passive: false });
  const c = () => { const r = plan.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  $('#plan-in').addEventListener('click', () => zoomAt(1.6, ...c()));
  $('#plan-out').addEventListener('click', () => zoomAt(1 / 1.6, ...c()));
  $('#plan-reset').addEventListener('click', () => setVB(vb0.slice()));
})();

// ------------------------------------------------------------------ plot table ("View table")
const tbody = $('#plot-table tbody');
let sortK = 'no', sortDir = 1, faceF = '', useF = '', query = '';
const numKey = (p) => parseInt(p.label, 10) * 10 + (p.id.endsWith('B') ? 1 : 0);
const dirAbbr = { North: 'N', South: 'S', East: 'E', West: 'W', 'North-east': 'NE', 'North-west': 'NW', 'South-east': 'SE', 'South-west': 'SW' };
const roadAbbr = { R40: 'Main Rd', R30A: 'Rd A', R30B: 'Rd B', R30C: 'Rd C', R30D: 'Rd D', REW: 'Cross Rd', HWY: 'Highway' };
function renderTable() {
  const key = { no: numKey, size: (p) => p.area_sqft, sqft: (p) => p.area_sqft, sqyd: (p) => p.area_sqyd, ank: (p) => p.ankanams, face: (p) => p.facing.direction + p.label.padStart(3, '0') }[sortK];
  const matchFace = (p) => !faceF || p.facing.direction === faceF || p.facing.direction.startsWith(faceF + '-') || p.facing.direction.endsWith('-' + faceF.toLowerCase());
  const matchUse = (p) => !useF || (useF === 'residential' ? p.use !== 'commercial' : p.use === useF);
  const rows = state.plots.filter((p) => matchFace(p) && matchUse(p) && (!query || p.label.startsWith(query)));
  rows.sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * sortDir; });
  const frag = document.createDocumentFragment();
  for (const p of rows) {
    const tr = document.createElement('tr'); tr.dataset.id = p.id; tr.tabIndex = 0;
    const size = p.dims_ft.kind === 'rect' ? `${p.dims_ft.front_ft} × ${p.dims_ft.depth_ft}′` : 'Irregular';
    const sub = p.use === 'commercial' ? 'Commercial' : p.use === 'apartment' ? 'G+5 apartment' : (p.dup ? roadAbbr[p.facing.roads[0]] || '' : '');
    const cells = [[p.label, sub], [size], [nf.format(p.area_sqft)], [nf1.format(p.area_sqyd)], [nf1.format(p.ankanams)], [dirAbbr[p.facing.direction] || p.facing.direction, p.facing.roads.map((r) => roadAbbr[r]).join(' & ')]];
    cells.forEach(([a, b], i) => {
      const td = document.createElement('td'); if (i >= 2 && i <= 4) td.className = 'n';
      if (i === 0) td.appendChild(el('i', 'use-dot ' + (p.use || '')));
      td.appendChild(document.createTextNode(a));
      if (b) td.appendChild(el('small', '', b));
      tr.appendChild(td);
    });
    frag.appendChild(tr);
  }
  tbody.textContent = ''; tbody.appendChild(frag);
  $('#tcount').textContent = rows.length === state.plots.length ? `${rows.length} plots` : `${rows.length} of ${state.plots.length} plots`;
  const ids = new Set(rows.map((p) => p.id));
  $$('#plan .plot').forEach((e) => e.classList.toggle('dim', !!(faceF || query || useF) && !ids.has(e.dataset.id)));
  markSel(state.sel);
}
const pickRow = (tr) => { if (!tr) return; const p = state.byId[tr.dataset.id]; openCard(p, 'table'); focusPlanOn(p); };
tbody.addEventListener('click', (e) => pickRow(e.target.closest('tr')));
tbody.addEventListener('keydown', (e) => { if (e.key === 'Enter') pickRow(e.target.closest('tr')); });
$$('#plot-table th').forEach((th) => th.querySelector('button').addEventListener('click', () => {
  const k = th.dataset.k; if (sortK === k) sortDir = -sortDir; else { sortK = k; sortDir = 1; }
  $$('#plot-table th').forEach((h) => h.removeAttribute('aria-sort'));
  th.setAttribute('aria-sort', sortDir > 0 ? 'ascending' : 'descending');
  renderTable();
}));
$('#plot-q').addEventListener('input', (e) => { query = e.target.value.trim().replace(/[^0-9]/g, ''); renderTable(); });
const seg = (sel, attr, set) => $$(sel + ' button').forEach((b) => b.addEventListener('click', () => { set(b.dataset[attr]); $$(sel + ' button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderTable(); }));
seg('#face-seg', 'f', (v) => { faceF = v; });
seg('#use-seg', 'u', (v) => { useF = v; });
$('#open-table').addEventListener('click', (e) => { e.preventDefault(); const d = $('#plot-list'); d.open = true; d.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); });

// ------------------------------------------------------------------ 3D explorer (on demand)
const stage3d = $('#stage3d');
let model = null, failed3d = false;
function setView(id) {
  state.view = id; const v = viewById[id];
  $('#stage-name').textContent = v.name;
  for (const b of $$('#view-list .view-option')) { const s = b.dataset.view === id; b.classList.toggle('selected', s); b.setAttribute('aria-pressed', String(s)); }
}
function posterFor(id) { const v = viewById[id], img = $('#poster-img'); img.src = `media/${v.img}.jpg`; img.alt = v.name; }
(function buildViews() {
  const box = $('#view-list');
  for (const v of VIEWS) {
    const b = el('button', 'view-option' + (v.id === 'overview' ? ' selected' : '')); b.type = 'button'; b.dataset.view = v.id; b.setAttribute('aria-pressed', String(v.id === 'overview'));
    const img = el('img'); img.loading = 'lazy'; img.src = `media/${v.img}_thumb.jpg`; img.alt = ''; img.width = 200; img.height = 132;
    const s = el('span'); s.append(el('b', '', v.name), el('small', '', v.sub));
    const ic = svgEl('svg', { class: 'ic view-focus' }); svgEl('use', { href: '#focus' }, ic);
    b.append(img, s, ic);
    b.addEventListener('click', () => {
      setView(v.id);
      if (failed3d) { posterFor(v.id); return; }
      if (state.viewer) { state.viewer.preset(v.preset); return; }
      posterFor(v.id);
      loadViewer(); // applies the selected viewpoint once ready
    });
    box.appendChild(b);
  }
})();
function fail3D(text) {
  failed3d = true;
  $('#model-poster').hidden = false; $('#stage-tools').hidden = true; $('#stage-legend').hidden = true;
  $('#load-model').hidden = true; $('#load-progress').hidden = true;
  $('#load-status').textContent = text;
  $('#stage-hint span:last-child').textContent = 'Rendered project views';
  posterFor(state.view);
}
async function loadViewer() {
  if (state.viewer) return state.viewer;
  if (state.viewerLoading) return state.viewerLoading;
  if (failed3d) return null;
  const btn = $('#load-model'), prog = $('#load-progress'), msg = $('#load-status');
  btn.disabled = true; btn.classList.add('loading'); $('#load-label').textContent = 'Loading 3D model'; prog.hidden = false; msg.textContent = '';
  state.viewerLoading = (async () => {
    try {
      const [mod, trees, lm] = await Promise.all([import('./viewer3d.js?v=4ef67589'), getJSON('data/trees.json'), getJSON('data/landmarks.json').catch(() => null)]);
      const v = await mod.createViewer(stage3d, {
        plots: state.plots, trees, model, landmarks: lm ? lm.landmarks : [],
        onProgress: (n, t) => { prog.firstElementChild.style.width = Math.min(100, (n / t) * 100).toFixed(1) + '%'; msg.textContent = `${mb(n)} of ${mb(t)}`; },
        onSelect: (p) => { if (p) openCard(p, '3d'); else if (cardFrom === '3d') openCard(null); },
        onError: () => { try { state.viewer && state.viewer.dispose(); } catch (e) {} state.viewer = null; $('#canvas-host').textContent = ''; fail3D('The 3D view stopped on this device. Choose a viewpoint to see its rendering, or use the site plan below.'); },
      });
      state.viewer = v;
      $('#model-poster').hidden = true; $('#loader-box').hidden = true; $('#stage-tools').hidden = false; $('#stage-legend').hidden = false;
      $('#stage-hint span:last-child').textContent = coarse ? 'Drag to rotate · Pinch to zoom · Tap a plot' : 'Drag to rotate · Scroll to zoom · Click a plot';
      if (state.view !== 'overview') v.preset(viewById[state.view].preset, 1);
      return v;
    } catch (e) {
      console.warn('3D unavailable:', e && e.message);
      btn.disabled = false; btn.classList.remove('loading');
      fail3D(e && e.message === 'webgl-unavailable' ? 'This browser cannot show 3D graphics. Choose a viewpoint to see its rendering; the site plan below is interactive.' : 'The 3D model could not be loaded. Choose a viewpoint to see its rendering, or use the site plan below.');
      return null;
    }
  })();
  return state.viewerLoading;
}
$('#load-model').addEventListener('click', loadViewer);
$('#zoom-in').addEventListener('click', () => state.viewer && state.viewer.zoom(1.35));
$('#zoom-out').addEventListener('click', () => state.viewer && state.viewer.zoom(1 / 1.35));
$('#reset-view').addEventListener('click', () => { if (state.viewer) { closeCard(); state.viewer.preset(viewById[state.view].preset); } });
function toggleBtn(btn, onLabel, offLabel, fn) {
  btn.addEventListener('click', () => { const on = btn.getAttribute('aria-pressed') !== 'true'; btn.setAttribute('aria-pressed', String(on)); btn.setAttribute('aria-label', on ? onLabel : offLabel); fn(on); });
}
toggleBtn($('#labels-btn'), 'Hide plot numbers', 'Show plot numbers', (on) => state.viewer && state.viewer.setLabels(on));
toggleBtn($('#overlay-btn'), 'Hide commercial and apartment colours', 'Show commercial and apartment colours', (on) => { if (state.viewer) state.viewer.setOverlay(on); $('#stage-legend').hidden = !on; });
$('#expand-view').addEventListener('click', () => { const on = expanded !== stage3d; if (on && !state.viewer && !failed3d) loadViewer(); setExpanded(on ? stage3d : null); });
$('#hero-explore').addEventListener('click', (e) => { e.preventDefault(); goTo('explore'); history.replaceState(null, '', '#explore'); });

// ------------------------------------------------------------------ 360° look around (on demand)
const stage360 = $('#stage360');
let panos = [];
async function startPano(id) {
  const prog = $('#pano-prog'), msg = $('#pano-msg');
  if (!state.pano) {
    $('#pano-start').hidden = true; prog.hidden = false; msg.textContent = 'Loading viewer…';
    try {
      const mod = await import('./pano.js?v=4ef67589');
      state.pano = mod.createPano(stage360, {
        panos,
        onProgress: (n, t) => { prog.firstElementChild.style.width = (t ? Math.min(100, (n / t) * 100) : 50).toFixed(1) + '%'; msg.textContent = t ? `${mb(n)} of ${mb(t)}` : mb(n); },
        onChange: (p, st) => {
          if (st === 'loading') { $('#pano-veil').hidden = false; prog.hidden = false; $('#pano-start').hidden = true; }
          if (st === 'ready') {
            $('#pano-veil').hidden = true; $('#pano-poster-box').hidden = true; $('#pano-tools').hidden = false;
            $('#pano-badge').hidden = !p.placeholder; $('#pano-name').textContent = p.title;
            $('#pano-hint').textContent = coarse ? 'Drag to look · Pinch to zoom · Tap a marker' : 'Drag to look around · Click a marker to move';
            for (const t of $$('#pano-thumbs .view-option')) { const s = t.dataset.id === p.id; t.classList.toggle('selected', s); t.setAttribute('aria-pressed', String(s)); }
          }
          if (st === 'error') { msg.textContent = 'This view could not be loaded. Try another viewpoint.'; prog.hidden = true; }
        },
      });
    } catch (e) { msg.textContent = 'This browser cannot show 360° views.'; prog.hidden = true; return; }
  }
  state.pano.show(id);
}
$('#pano-start').addEventListener('click', () => startPano(panos[0] && panos[0].id));
$('#pano-in').addEventListener('click', () => state.pano && state.pano.zoom(-10));
$('#pano-out').addEventListener('click', () => state.pano && state.pano.zoom(10));
$('#pano-fs').addEventListener('click', () => { const on = expanded !== stage360; if (on && !state.pano && panos[0]) startPano(panos[0].id); setExpanded(on ? stage360 : null); });
function buildThumbs() {
  const box = $('#pano-thumbs'); box.textContent = '';
  const short = { arch_out: 'From the highway', main_road: 'Inside the arch', junction: 'Where the roads cross', park: 'Walking track', apartment: 'Plot 76, G+5', drone: '60 m up' };
  panos.forEach((p, i) => {
    const b = el('button', 'view-option' + (i === 0 ? ' selected' : '')); b.type = 'button'; b.dataset.id = p.id; b.setAttribute('aria-pressed', String(i === 0));
    const img = el('img'); img.loading = 'lazy'; img.alt = ''; img.src = p.thumb || p.file_small || p.file; img.width = 200; img.height = 132;
    const s = el('span'); s.append(el('b', '', p.title.split(',')[0]), el('small', '', short[p.id] || '360° view'));
    const ic = svgEl('svg', { class: 'ic view-focus' }); svgEl('use', { href: '#focus' }, ic);
    b.append(img, s, ic);
    b.addEventListener('click', () => {
      for (const t of $$('#pano-thumbs .view-option')) { const sel = t === b; t.classList.toggle('selected', sel); t.setAttribute('aria-pressed', String(sel)); }
      $('#pano-name').textContent = p.title; startPano(p.id);
    });
    box.appendChild(b);
  });
  if (panos[0]) { $('#pano-name').textContent = panos[0].title; const kb = panos[0].bytes_small || panos[0].bytes; $('#pano-msg').textContent = kb ? `About ${mb(kb)} per view` : ''; }
}

// ------------------------------------------------------------------ neighbourhood
const GROUP_COL = { worship: '#a8793f', schools: '#4f7a58', everyday: '#5f7486', travel: '#b8693d' };
function buildNeighbourhood(L) {
  const groupsBox = $('#nb-groups'); groupsBox.textContent = '';
  for (const g of L.groups) {
    const items = L.landmarks.filter((l) => l.group === g.id);
    if (!items.length) continue;
    const box = el('div', 'nb-group');
    const h = el('h3'); const dot = el('i'); dot.style.background = GROUP_COL[g.id] || '#777'; h.append(dot, document.createTextNode(g.title));
    const ul = el('ul');
    items.forEach((l, i) => { const li = el('li', i >= 5 ? 'more' : ''); li.append(el('b', '', l.name), el('span', '', l.dist)); ul.appendChild(li); });
    box.append(h, ul);
    if (items.length > 5) {
      const more = el('button', 'nb-more', `Show all ${items.length}`); more.type = 'button';
      more.addEventListener('click', () => { const o = box.classList.toggle('open'); more.textContent = o ? 'Show fewer' : `Show all ${items.length}`; });
      box.appendChild(more);
    }
    groupsBox.appendChild(box);
  }
  // diagram: distance on a compressed (log) scale, true bearing, north up
  const map = $('#nb-map'); map.textContent = '';
  const narrow = (map.clientWidth || window.innerWidth) < 560;      // phones: square map, larger type
  const S = narrow ? 212 : 200, SX = narrow ? 212 : 300, R = narrow ? 190 : 178, DMAX = 2600, FS = narrow ? 13.5 : 10;
  const rad = (d) => R * Math.log(1 + d / 70) / Math.log(1 + DMAX / 70);
  const svg = svgEl('svg', { viewBox: `${-SX} ${-S} ${2 * SX} ${2 * S}`, 'aria-hidden': 'true' }, map);
  for (const [d, t] of [[250, '250 m'], [500, '500 m'], [1000, '1 km'], [2000, '2 km']]) {
    const r = rad(d);
    svgEl('circle', { cx: 0, cy: 0, r, fill: 'none', stroke: '#c9d0bf', 'stroke-width': 1, 'stroke-dasharray': d >= 1000 ? '3 4' : '' }, svg);
    svgEl('text', { x: (-r * 0.74).toFixed(1), y: (-r * 0.68).toFixed(1), 'font-size': FS * 0.95, fill: '#8a9687', 'font-weight': 600, 'text-anchor': 'middle', 'paint-order': 'stroke', stroke: '#eef0e6', 'stroke-width': 3 }, svg).textContent = t;
  }
  svgEl('circle', { cx: 0, cy: 0, r: 17, fill: '#18382a' }, svg);
  const brand = svgEl('g', { transform: 'translate(-9.5,-10.5) scale(.48)', fill: 'none', stroke: '#f3e7c8', 'stroke-width': 2.4, 'stroke-linejoin': 'round' }, svg);
  svgEl('path', { d: 'M3.5 36.5V12.8L20 4l16.5 8.8v23.7M8.6 36.5V16L20 9.9 31.4 16v20.5M14 36.5V19l6-3.3 6 3.3v17.5M2 37h36' }, brand);
  const SHORT = [[/^Christ Lutheran/, 'Christ Lutheran Ch.'], [/^C\.S\.I Town/, 'C.S.I Town Church'], [/^Kasi Viswanath/, 'Kasi Viswanath Temple'],
    [/^Nandi Circle/, 'Nandi Circle'], [/^NH bypass/, 'NH bypass'], [/^Srikalahasti Temple/, 'Srikalahasti Temple'],
    [/^Srikalahasti Bus Stand/, 'Bus stand'], [/Railway Station/, 'Railway station'], [/^Hosanna/, 'Hosanna Mandiram']];
  const labelOf = (l) => { const m = SHORT.find(([re]) => re.test(l.name)); return m ? m[1] : null; };
  const placed = [];
  for (const l of L.landmarks.slice().reverse()) {
    const d = Math.min(l.dist_m, DMAX), a = Math.atan2(l.e, l.n);
    const r = rad(d), x = Math.sin(a) * r, y = -Math.cos(a) * r;
    const col = GROUP_COL[l.group] || '#777', lb = labelOf(l);
    if (!(lb && narrow)) svgEl('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: lb ? 5.2 : 3.4, fill: col, stroke: '#f8f8f2', 'stroke-width': 1.4 }, svg);
    if (lb) placed.push({ l, x, y, lb, col });
  }
  const oldKey = $('#nb-key'); if (oldKey) oldKey.remove();
  if (narrow) {
    // phones: no room for callouts beside the rings, so the named places get numbered markers and a key below
    placed.sort((p, q) => p.l.dist_m - q.l.dist_m);
    const pts = placed.map((q) => ({ q, x: q.x, y: q.y }));
    const GAP = 25, CORE = 31;
    for (let it = 0; it < 80; it++) {
      for (let i = 0; i < pts.length; i++) {
        const A = pts[i]; const dc = Math.hypot(A.x, A.y) || 1;
        if (dc < CORE) { A.x *= CORE / dc; A.y *= CORE / dc; }
        for (let j = i + 1; j < pts.length; j++) {
          const B = pts[j]; let dx = B.x - A.x, dy = B.y - A.y; let d = Math.hypot(dx, dy);
          if (d >= GAP) continue;
          if (d < 0.01) { dx = 1; dy = 0; d = 1; }
          const k = (GAP - d) / 2 / d; A.x -= dx * k; A.y -= dy * k; B.x += dx * k; B.y += dy * k;
        }
        A.x = Math.max(-SX + 14, Math.min(SX - 14, A.x)); A.y = Math.max(-S + 14, Math.min(S - 30, A.y));
      }
    }
    const key = el('ol', 'nb-key'); key.id = 'nb-key';
    pts.forEach((P, i) => {
      if (Math.hypot(P.x - P.q.x, P.y - P.q.y) > 5) {
        svgEl('path', { d: `M${P.q.x.toFixed(1)} ${P.q.y.toFixed(1)}L${P.x.toFixed(1)} ${P.y.toFixed(1)}`, stroke: '#8f9c88', 'stroke-width': 1, fill: 'none' }, svg);
        svgEl('circle', { cx: P.q.x.toFixed(1), cy: P.q.y.toFixed(1), r: 2.6, fill: P.q.col }, svg);
      }
    });
    pts.forEach((P, i) => {
      svgEl('circle', { cx: P.x.toFixed(1), cy: P.y.toFixed(1), r: 11, fill: P.q.col, stroke: '#f8f8f2', 'stroke-width': 1.6 }, svg);
      svgEl('text', { x: P.x.toFixed(1), y: (P.y + 4.4).toFixed(1), 'font-size': 12.5, 'font-weight': 700, fill: '#fff', 'text-anchor': 'middle' }, svg).textContent = String(i + 1);
      const li = el('li'); const n = el('i', '', String(i + 1)); n.style.background = P.q.col;
      const t = el('span'); t.append(document.createTextNode(P.q.lb), el('small', '', P.q.l.dist));
      li.append(n, t); key.appendChild(li);
    });
    map.after(key);
    placed.length = 0;
  }
  // callouts: west-side labels in a left column, east-side in a right column, joined to their dots by thin leaders
  for (const side of [-1, 1]) {
    const items = placed.filter((q) => (q.x < 0 ? -1 : 1) === side).sort((a, b) => a.y - b.y);
    let lastY = -Infinity;
    for (const q of items) {
      const txt = q.l.dist_m < 1000 ? `${q.lb} · ${q.l.dist}` : `${q.lb} · ${q.l.dist}`;
      const ty = Math.max(q.y + 3.5, lastY + FS * 1.3); lastY = ty;
      const tx = side < 0 ? -SX + 10 : SX - 10;
      const w = txt.length * FS * 0.53;
      const lx = side < 0 ? tx + w + 4 : tx - w - 4;
      if ((side < 0 && lx < q.x - 6) || (side > 0 && lx > q.x + 6)) svgEl('path', { d: `M${q.x.toFixed(1)} ${q.y.toFixed(1)}L${lx.toFixed(1)} ${(ty - 3.5).toFixed(1)}`, stroke: '#9aa792', 'stroke-width': 0.8, fill: 'none' }, svg);
      const t = svgEl('text', { x: tx, y: ty.toFixed(1), 'font-size': FS, 'font-weight': 600, fill: '#22362b', 'text-anchor': side < 0 ? 'start' : 'end', 'paint-order': 'stroke', stroke: '#eef0e6', 'stroke-width': 3.2, 'stroke-linejoin': 'round' }, svg);
      t.textContent = txt;
    }
  }
  const n = svgEl('g', { transform: `translate(${SX - 22},${-S + 26})` }, svg);
  svgEl('path', { d: 'M0 -12 7 7 0 3 -7 7z', fill: '#18382a' }, n);
  svgEl('text', { x: 0, y: 20, 'font-size': FS, 'font-weight': 700, fill: '#18382a', 'text-anchor': 'middle' }, n).textContent = 'N';
  svgEl('text', { x: -SX + 10, y: S - 12, 'font-size': FS * 0.9, fill: '#7d8a7a' }, svg).textContent = 'Compressed distance scale · north up';
}

// ------------------------------------------------------------------ features strip
const FEATURES = [
  ['roads', 'Cement concrete roads', 'A 40 ft main road and 30 ft internal roads, all in cement concrete.'],
  ['drains', 'Side drains', 'Drains run along both edges of the roads to carry rainwater away.'],
  ['commercial', 'Commercial frontage', 'Sixteen highway-facing plots are set aside as commercial plots for shops.'],
  ['wall', 'Compound wall', 'A compound wall runs around the layout, with the arch as the main entrance.'],
  ['trees', 'Avenue trees', 'Shade and flowering trees line the verges of the roads.'],
  ['park', 'Garden park', 'A 50-cent park with lawns and a walking track on the western side.'],
  ['arch', 'Entrance arch', 'The named entrance arch opens from the highway onto the 40 ft main road.'],
  ['apartment', 'G+5 apartment', 'A ground-plus-five apartment block is planned on plot 76.'],
];
// below-the-fold images: load when within ~700 px (browser lazy-loading starts far earlier on desktop)
const nearIO = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.src = e.target.dataset.src; nearIO.unobserve(e.target); } }, { rootMargin: '700px 0px' });
(function buildFeatures() {
  const g = $('#feature-strip');
  for (const [k, t, s] of FEATURES) {
    const a = el('article', 'feature');
    const img = el('img'); img.loading = 'lazy'; img.decoding = 'async'; img.dataset.src = k === 'commercial' ? 'media/view_commercial.jpg' : `media/feature_${k}.jpg`; img.alt = t; nearIO.observe(img); img.width = 1200; img.height = 900;
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; });
    const d = el('div'); d.append(el('h3', '', t), el('p', '', s));
    a.append(img, d); g.appendChild(a);
  }
})();

// ------------------------------------------------------------------ footer contacts (data/site.json; all fields optional)
function buildContact(s) {
  const box = $('#contact'); box.textContent = '';
  const add = (label, text, href) => {
    const row = el('span'); row.append(document.createTextNode(label + ': '));
    if (href) { const a = el('a', '', text); a.href = href; if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; } row.appendChild(a); }
    else row.appendChild(document.createTextNode(text));
    box.appendChild(row);
  };
  const digits = (x) => String(x).replace(/[^0-9+]/g, '');
  if (s.developer) add('Developer', s.developer);
  if (s.phone) add('Phone', s.phone, 'tel:' + digits(s.phone));
  if (s.whatsapp) add('WhatsApp', s.whatsapp, 'https://wa.me/' + digits(s.whatsapp).replace(/^\+/, ''));
  if (s.email) add('Email', s.email, 'mailto:' + s.email);
  if (s.website) add('Website', s.website.replace(/^https?:\/\//, ''), /^https?:/.test(s.website) ? s.website : 'https://' + s.website);
  if (s.tagline) box.appendChild(el('span', '', s.tagline));
}

// ------------------------------------------------------------------ routing (plain #name hashes)
function route() {
  const h = location.hash.slice(1);
  if (h === 'film') { playFilm(); return; }
  if (filmDialog.open) filmDialog.close();
  if (h === 'plot-list') { const d = $('#plot-list'); d.open = true; }
  if (h && /^[a-z0-9-]+$/.test(h)) goTo(h);
}
addEventListener('hashchange', route);

// ------------------------------------------------------------------ boot
(async () => {
  try {
    const [pj, P] = await Promise.all([getJSON('data/plots.json'), getJSON('data/plan.json')]);
    state.plots = pj.plots; state.byId = Object.fromEntries(pj.plots.map((p) => [p.id, p])); state.plan = P;
    buildPlan(P, state.plots); renderTable();
  } catch (e) { console.warn('plan data missing', e); }
  getJSON('data/landmarks.json').then(buildNeighbourhood).catch(() => { $('#neighbourhood').hidden = true; });
  getJSON('data/site.json').then(buildContact).catch(() => {});
  getJSON('data/panos.json').then((j) => { panos = Array.isArray(j) ? j : j.panos || []; if (panos.length) buildThumbs(); else $('#look-around').hidden = true; }).catch(() => { $('#look-around').hidden = true; });
  try {
    model = await getJSON('data/model.json');
    const f = model.files || {};
    let wasm = true; try { new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); } catch (e) { wasm = false; }
    const pick = (b) => (wasm && f[b + '.m.glb'] ? f[b + '.m.glb'] : f[b + '.glb'] || 0);
    $('#load-label').textContent = `Open 3D model · ${mb(pick('core') + pick('context') + 260000)}`;
  } catch (e) { /* label stays generic */ }
  if (location.hash) requestAnimationFrame(route);
})();
