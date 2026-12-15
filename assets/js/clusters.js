// Which pins stand alone and which share a numbered circle, measured on the screen. Pure, no map library.

/** Two pins stay apart down to this distance (px). Their heads are 24 px wide, so both croissants still show. */
export const PIN_GAP = 16;
/** A circle (30 px wide) takes in what it would otherwise cover. */
export const CIRCLE_GAP = 24;
/** Zoom is rounded down to these steps, so groups hold still within a step. */
const STEP = 0.25;

export const zoomStep = (zoom) => Math.floor(zoom / STEP) * STEP;

function project({ lng, lat }, zoom) {
  const size = 512 * 2 ** zoom;
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
}

/** Groups of places at a zoom level: the closest two merge first, until everything left is far enough apart. */
export function groupPlaces(places, zoom) {
  const z = zoomStep(zoom);
  const groups = places.map((p) => ({ places: [p], ...project(p, z) }));
  for (;;) {
    let best = null;
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const a = groups[i];
        const b = groups[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const gap = a.places.length + b.places.length > 2 ? CIRCLE_GAP : PIN_GAP;
        if (d < gap && (!best || d < best.d)) best = { d, i, j };
      }
    }
    if (!best) return groups.map((g) => g.places);
    const [b] = groups.splice(best.j, 1);
    const a = groups[best.i];
    const n = a.places.length;
    const m = b.places.length;
    groups[best.i] = { places: [...a.places, ...b.places], x: (a.x * n + b.x * m) / (n + m), y: (a.y * n + b.y * m) / (n + m) };
  }
}

/** The zoom at which a group first comes apart, at most maxZoom. */
export function splitZoom(places, zoom, maxZoom) {
  let z = zoomStep(zoom) + STEP;
  while (z < maxZoom && groupPlaces(places, z).length === 1) z += STEP;
  return Math.min(z, maxZoom);
}
