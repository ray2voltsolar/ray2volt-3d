// Acceptance check of the tray routes, for the browser harness and for Node:
//   tools/node -e "import('./webapp/js/solar/bos-route-check.js').then(async (c) => console.log(c.checkRoutes(await import('./webapp/js/site-data.js'))))"
import { conductors, dcRuns, roofLegs, stepOvers, walkRects } from './bos-route.js';

/** { trayLegs, overModule: [..], onCentreLine: [..], conductorsAtModules: [..], nearestCentre (m), stepOvers, badPoints } — the first three lists must be empty. */
export function checkRoutes(site) {
  const legs = roofLegs(site), ways = walkRects(site), overModule = [], onCentreLine = [];
  let nearestCentre = Infinity;
  const boxes = site.computeLayout().map((m) => { const q = m.corners.map((c) => site.p2b(c[0], c[1])); return { id: m.id, u0: Math.min(...q.map((c) => c[0])), u1: Math.max(...q.map((c) => c[0])), v0: Math.min(...q.map((c) => c[1])), v1: Math.max(...q.map((c) => c[1])) }; });
  const overlap = (a, b, e = 1e-4) => Math.min(a.u1, b.u1) - Math.max(a.u0, b.u0) > e && Math.min(a.v1, b.v1) - Math.max(a.v0, b.v0) > e;
  for (const l of legs) {
    for (const b of boxes) if (overlap(l, b)) overModule.push(`${l.id} over ${b.id}`);
    for (const w of ways) {
      if (w.along !== l.along || !overlap(l, w)) continue;
      const off = Math.abs(l.at - w.at), half = (l.along === 'u' ? l.v1 - l.v0 : l.u1 - l.u0) / 2;
      nearestCentre = Math.min(nearestCentre, off);
      if (off < half) onCentreLine.push(`${l.id} on ${w.plane}/${w.kind} (${off.toFixed(2)} m from its centre line)`);
    }
  }
  // Down conductors on the roof keep 0.15 m from every module.
  const conductorsAtModules = conductors(site).flatMap(({ id, points }) => points.slice(1).flatMap((b, i) => {
    const a = points[i], e = .15, strip = { u0: Math.min(a[0], b[0]) - e, u1: Math.max(a[0], b[0]) + e, v0: Math.min(a[1], b[1]) - e, v1: Math.max(a[1], b[1]) + e };
    return Math.max(a[2], b[2]) < 8 || id.startsWith('EP') ? [] : boxes.filter((m) => overlap(strip, m)).map((m) => `${id} at ${m.id}`);     // the frame bonds (EP) start at the modules
  }));
  const all = [...dcRuns(site), ...conductors(site)], badPoints = all.filter((r) => r.points.some((p, i) => !p.every(Number.isFinite) || (i && Math.hypot(...p.map((x, k) => x - r.points[i - 1][k])) < .02))).map((r) => r.id);
  return { trayLegs: legs.length, overModule, onCentreLine, conductorsAtModules, nearestCentre: +nearestCentre.toFixed(3), stepOvers: stepOvers(site).length, badPoints };
}
