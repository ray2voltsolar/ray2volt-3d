// Nandi Enclave: standalone full-screen 3D explorer (3D model + 360° views). Reuses the main site's viewer,
// models, panoramas and data from the parent folder.
const BASE = '../';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const nf = new Intl.NumberFormat('en-IN');
const nf1 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches;
const getJSON = (u) => fetch(BASE + u).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
const mb = (b) => (b / 1048576).toFixed(b > 10485760 ? 0 : 1) + ' MB';

const VIEWS = [
  { id: 'overview', preset: 'aerial', name: 'Site overview', sub: 'Full layout', img: 'view_overview' },
  { id: 'arch', preset: 'arch', name: 'Entrance arch', sub: '40 ft main road', img: 'view_arch' },
  { id: 'main', preset: 'main', name: 'Main road', sub: 'Avenue trees & drains', img: 'view_main' },
  { id: 'commercial', preset: 'commercial', name: 'Commercial frontage', sub: 'Highway-facing plots', img: 'view_commercial' },
  { id: 'park', preset: 'park', name: 'Garden park', sub: 'Lawns & walking track', img: 'view_park' },
  { id: 'apartment', preset: 'apartment', name: 'Plot 76 apartment', sub: 'Ground + 5 floors', img: 'view_apartment' },
  { id: 'plots', preset: 'plots', name: 'Plots', sub: 'Numbered layout', img: 'view_plots' },
];
const viewById = Object.fromEntries(VIEWS.map((v) => [v.id, v]));
const PANO_SUB = { arch_out: 'From the highway', main_road: 'Inside the arch', junction: 'Where the roads cross', park: 'Walking track', apartment: 'Plot 76, G+5', drone: '60 m up' };
const USE_TXT = { residential: 'Residential plot', commercial: 'Commercial plot', apartment: 'Apartment plot · G+5' };

const state = { mode: '3d', view: 'overview', pano: null, viewer: null, viewerLoading: null, panoView: null, plots: [], panos: [], model: null, failed3d: false };
const stage3d = $('#stage3d'), stage360 = $('#stage360'), rail = $('#rail'), card = $('#card');

// ------------------------------------------------------------------ small helpers
let toastT = 0;
function toast(t) { const b = $('#toast'); b.textContent = t; clearTimeout(toastT); toastT = setTimeout(() => { b.textContent = ''; }, 2600); }
function setHash() {
  const h = state.mode === '360' ? '#360' + (state.panoView ? '/' + state.panoView : '') : (state.view === 'overview' ? '' : '#3d/' + state.view);
  history.replaceState(null, '', location.pathname + location.search + h);
}
function readHash() {
  const m = /^#(3d|360)(?:\/([\w-]+))?/.exec(location.hash || '');
  if (!m) return;
  state.mode = m[1];
  if (m[1] === '3d' && m[2] && viewById[m[2]]) state.view = m[2];
  if (m[1] === '360' && m[2]) state.panoView = m[2];
}

// ------------------------------------------------------------------ viewpoint rail
function buildRail() {
  rail.textContent = '';
  const chip = (id, img, name, sub, on, fn) => {
    const b = el('button', 'xchip'); b.type = 'button'; b.dataset.id = id; b.setAttribute('aria-pressed', String(on));
    const im = el('img'); im.alt = ''; im.loading = 'lazy'; im.src = BASE + img; im.width = 116; im.height = 80;
    const s = el('span'); s.append(el('b', '', name), el('small', '', sub));
    b.append(im, s); b.addEventListener('click', fn); rail.appendChild(b);
  };
  if (state.mode === '3d') for (const v of VIEWS) chip(v.id, `media/${v.img}_thumb.jpg`, v.name, v.sub, v.id === state.view, () => setView(v.id));
  else for (const p of state.panos) chip(p.id, p.thumb || p.file_small || p.file, p.title.split(',')[0], PANO_SUB[p.id] || '360° view', p.id === state.panoView, () => showPano(p.id));
  markRail();
}
function markRail() {
  const cur = state.mode === '3d' ? state.view : state.panoView;
  for (const b of $$('.xchip', rail)) {
    const on = b.dataset.id === cur; b.setAttribute('aria-pressed', String(on));
    if (on) { const r = b.getBoundingClientRect(), R = rail.getBoundingClientRect(); if (r.left < R.left + 8 || r.right > R.right - 8) rail.scrollTo({ left: b.offsetLeft - 16, behavior: 'smooth' }); }
  }
}

// ------------------------------------------------------------------ plot card
function openCard(p) {
  if (!p) { card.hidden = true; return; }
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
  card.hidden = false;
}
function closeCard() { card.hidden = true; if (state.viewer) state.viewer.select(null, false); }
$('#card-x').addEventListener('click', closeCard);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !card.hidden) closeCard(); });

// ------------------------------------------------------------------ 3D model
function fail3D(text) {
  state.failed3d = true;
  $('#model-poster').hidden = false; $('#stage-tools').hidden = true; $('#stage-legend').hidden = true; $('#loader-box').hidden = false;
  const box = $('#xload'); box.classList.add('err');
  $('#load-label').textContent = '3D view unavailable'; $('#load-progress').hidden = true;
  const msg = $('#load-status'); msg.textContent = text + ' ';
  const a = el('a', '', 'Open the 360° views'); a.href = '#360'; a.addEventListener('click', (e) => { e.preventDefault(); setMode('360'); }); msg.appendChild(a);
}
function setView(id) {
  state.view = id; $('#stage-name').textContent = viewById[id].name; markRail(); setHash(); closeCard();
  if (state.viewer) state.viewer.preset(viewById[id].preset);
}
async function loadViewer() {
  if (state.viewer) return state.viewer;
  if (state.viewerLoading) return state.viewerLoading;
  if (state.failed3d) return null;
  const prog = $('#load-progress'), msg = $('#load-status');
  state.viewerLoading = (async () => {
    try {
      const [mod, trees, lm] = await Promise.all([import('../js/viewer3d.js?v=a34b770b'), getJSON('data/trees.json'), getJSON('data/landmarks.json').catch(() => null)]);
      const v = await mod.createViewer(stage3d, {
        plots: state.plots, trees, model: state.model, landmarks: lm ? lm.landmarks : [], base: BASE,
        onProgress: (n, t) => { prog.firstElementChild.style.width = Math.min(100, (n / t) * 100).toFixed(1) + '%'; msg.textContent = `${mb(n)} of ${mb(t)}`; },
        onSelect: (p) => openCard(p || null),
        onError: () => { try { state.viewer && state.viewer.dispose(); } catch (e) {} state.viewer = null; $('#canvas-host').textContent = ''; fail3D('The 3D view stopped on this device.'); },
      });
      state.viewer = v;
      $('#model-poster').hidden = true; $('#loader-box').hidden = true; $('#stage-tools').hidden = false; $('#stage-legend').hidden = false;
      $('#stage-hint span:last-child').textContent = coarse ? 'Drag to rotate · Pinch to zoom · Tap a plot' : 'Drag to rotate · Scroll to zoom · Click a plot';
      if (state.view !== 'overview') v.preset(viewById[state.view].preset, 1);
      return v;
    } catch (e) {
      console.warn('3D unavailable:', e && e.message);
      fail3D(e && e.message === 'webgl-unavailable' ? 'This browser cannot show 3D graphics.' : 'The 3D model could not be loaded. Check the connection and reload the page.');
      return null;
    }
  })();
  return state.viewerLoading;
}
$('#zoom-in').addEventListener('click', () => state.viewer && state.viewer.zoom(1.35));
$('#zoom-out').addEventListener('click', () => state.viewer && state.viewer.zoom(1 / 1.35));
$('#reset-view').addEventListener('click', () => { if (state.viewer) { closeCard(); state.viewer.preset(viewById[state.view].preset); } });
function toggleBtn(btn, onLabel, offLabel, fn) {
  btn.addEventListener('click', () => { const on = btn.getAttribute('aria-pressed') !== 'true'; btn.setAttribute('aria-pressed', String(on)); btn.setAttribute('aria-label', on ? onLabel : offLabel); fn(on); });
}
toggleBtn($('#labels-btn'), 'Hide plot numbers', 'Show plot numbers', (on) => state.viewer && state.viewer.setLabels(on));
toggleBtn($('#overlay-btn'), 'Hide commercial and apartment colours', 'Show commercial and apartment colours', (on) => { if (state.viewer) state.viewer.setOverlay(on); $('#stage-legend').hidden = !on; });

// ------------------------------------------------------------------ 360° views
async function showPano(id) {
  const prog = $('#pano-prog'), msg = $('#pano-msg'), veil = $('#pano-veil');
  const p = state.panos.find((q) => q.id === id) || state.panos[0];
  if (!p) return;
  state.panoView = p.id; $('#pano-name').textContent = p.title; markRail(); setHash();
  if (!state.pano) {
    veil.hidden = false; prog.hidden = false; msg.textContent = '';
    try {
      const mod = await import('../js/pano.js?v=a34b770b');
      state.pano = mod.createPano(stage360, {
        panos: state.panos, base: BASE,
        onProgress: (n, t) => { prog.firstElementChild.style.width = (t ? Math.min(100, (n / t) * 100) : 50).toFixed(1) + '%'; msg.textContent = t ? `${mb(n)} of ${mb(t)}` : mb(n); },
        onChange: (q, st) => {
          if (st === 'loading') { veil.hidden = false; prog.hidden = false; prog.firstElementChild.style.width = '0'; }
          if (st === 'ready') {
            veil.hidden = true; $('#pano-poster-box').hidden = true; $('#pano-tools').hidden = false;
            state.panoView = q.id; $('#pano-name').textContent = q.title; markRail(); setHash();
            $('#pano-hint').textContent = coarse ? 'Drag to look · Pinch to zoom · Tap a marker' : 'Drag to look around · Click a marker to move';
          }
          if (st === 'error') { veil.hidden = false; msg.textContent = 'This view could not be loaded. Try another viewpoint.'; prog.hidden = true; }
        },
      });
    } catch (e) { msg.textContent = 'This browser cannot show 360° views.'; prog.hidden = true; return; }
  }
  state.pano.show(p.id);
}
$('#pano-in').addEventListener('click', () => state.pano && state.pano.zoom(-10));
$('#pano-out').addEventListener('click', () => state.pano && state.pano.zoom(10));

// ------------------------------------------------------------------ mode switch
function setMode(m) {
  state.mode = m;
  for (const b of $$('#mode button')) b.setAttribute('aria-pressed', String(b.dataset.m === m));
  stage3d.hidden = m !== '3d'; stage360.hidden = m !== '360';
  if (m !== '3d') card.hidden = true;
  buildRail(); setHash();
  if (m === '3d') { if (state.viewer) state.viewer.resize(); else loadViewer(); } else showPano(state.panoView || (state.panos[0] && state.panos[0].id));
}
for (const b of $$('#mode button')) b.addEventListener('click', () => { if (state.mode !== b.dataset.m) setMode(b.dataset.m); });

// ------------------------------------------------------------------ share + full screen
$('#share').addEventListener('click', async () => {
  const url = location.href, data = { title: 'Nandi Enclave in 3D', text: 'Explore Nandi Enclave, near Nandi Circle, Srikalahasti, in 3D.', url };
  try { if (navigator.share) { await navigator.share(data); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { toast(url); }
});
const fsEl = document.documentElement;
const canFs = !!(fsEl.requestFullscreen || fsEl.webkitRequestFullscreen);
for (const b of $$('.fs-btn')) {
  b.hidden = !canFs;
  b.addEventListener('click', () => {
    const cur = document.fullscreenElement || document.webkitFullscreenElement;
    if (cur) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { const r = (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen).call(fsEl); if (r && r.catch) r.catch(() => {}); }
  });
}

// ------------------------------------------------------------------ start
(async function init() {
  readHash();
  const [pj, pn, model] = await Promise.all([
    getJSON('data/plots.json').catch(() => ({ plots: [] })),
    getJSON('data/panos.json').catch(() => []),
    getJSON('data/model.json').catch(() => null),
  ]);
  state.plots = pj.plots || []; state.panos = Array.isArray(pn) ? pn : pn.panos || []; state.model = model;
  if (!state.panos.length) $('#mode').hidden = true;
  if (state.mode === '360' && !state.panos.length) state.mode = '3d';
  $('#stage-name').textContent = viewById[state.view].name;
  if (!model) { buildRail(); fail3D('The 3D model could not be loaded. Check the connection and reload the page.'); return; }
  setMode(state.mode);
})();
