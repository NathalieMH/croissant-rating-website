// Which pins stand alone and which stand together in a bunch, measured on the screen. Pure, no map library.

/** Two pins stay apart down to this distance (px). Their heads are 24 px wide, so both croissants still show. */
export const PIN_GAP = 16;
/** Zoom is rounded down to these steps, so groups hold still within a step. */
const STEP = 0.25;

/** A bunch shows at most this many pins; "+N" below it counts the rest. */
export const MAX_SHOWN = 9;
/** Bunches join when they would collide even showing only this many pins each. */
const MIN_SHOWN = 3;
const PIN = { w: 24, h: 33 };
/** From pin to pin in a bunch (px), across and up: just far enough for every croissant to show. */
const ACROSS = 21;
const UP = 18;
const COUNT_HEIGHT = 15;
/** Pins per row, front row first. They narrow towards the spot on the map, like a bouquet. */
const ROWS = { 1: [1], 2: [2], 3: [1, 2], 4: [1, 3], 5: [2, 3], 6: [1, 2, 3], 7: [3, 4], 8: [1, 3, 4], 9: [2, 3, 4] };
/** Two neighbours may overlap by this much (px). */
const TOUCH = 4;

export const zoomStep = (zoom) => Math.floor(zoom / STEP) * STEP;

/** Where the tips of a bunch's pins go, in px from its spot on the map (x right, y down), front row first. */
export function bunchSlots(shown) {
  return ROWS[shown].flatMap((n, row) => Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * ACROSS, y: -row * UP, row })));
}

const SIZES = Object.fromEntries(Object.entries(ROWS).map(([shown, rows]) => [shown, { w: (Math.max(...rows) - 1) * ACROSS + PIN.w, h: (rows.length - 1) * UP + PIN.h }]));

/** The size of a bunch's pins in px. Its spot is at the bottom centre. */
export const bunchSize = (shown) => SIZES[shown];

function project({ lng, lat }, zoom) {
  const size = 512 * 2 ** zoom;
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Two stand at the point between them, more at the one nearest their middle, so a bunch is always at a real place. */
function join(a, b) {
  const members = [...a.members, ...b.members];
  const mean = (k) => members.reduce((sum, m) => sum + m[k], 0) / members.length;
  const middle = { x: mean('x'), y: mean('y'), lng: mean('lng'), lat: mean('lat') };
  const at = members.length === 2 ? middle : members.reduce((best, m) => (distance(m, middle) < distance(best, middle) ? m : best));
  return { members, x: at.x, y: at.y, lng: at.lng, lat: at.lat };
}

function collide(a, b, shownA, shownB) {
  if (a.members.length + b.members.length === 2) return distance(a, b) < PIN_GAP;
  const sizeA = SIZES[shownA];
  const sizeB = SIZES[shownB];
  const bottom = (g, shown) => g.y + (shown < g.members.length ? COUNT_HEIGHT : 0);
  return Math.abs(a.x - b.x) < (sizeA.w + sizeB.w) / 2 - TOUCH
    && Math.min(bottom(a, shownA), bottom(b, shownB)) - Math.max(a.y - sizeA.h, b.y - sizeB.h) > TOUCH;
}

const least = (g) => Math.min(g.members.length, MIN_SHOWN);

/**
 * Groups of places at a zoom level, each { places, lng, lat, shown }. The closest two that are in each other's
 * way join first, until nothing is. Then every bunch shows as many pins as it has room for, up to MAX_SHOWN.
 */
export function groupPlaces(places, zoom) {
  const z = zoomStep(zoom);
  const groups = places.map((p) => {
    const member = { place: p, lng: p.lng, lat: p.lat, ...project(p, z) };
    return { ...member, members: [member] };
  });
  for (;;) {
    let best = null;
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const a = groups[i];
        const b = groups[j];
        const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
        if ((!best || d < best.d) && collide(a, b, least(a), least(b))) best = { d, i, j };
      }
    }
    if (!best) break;
    const [b] = groups.splice(best.j, 1);
    groups[best.i] = join(groups[best.i], b);
  }
  for (const g of groups) g.shown = least(g);
  // One more pin each in turn, so neighbours share the room between them.
  for (let shown = MIN_SHOWN + 1; shown <= MAX_SHOWN; shown++) {
    for (const g of groups) {
      if (g.members.length >= shown && groups.every((o) => o === g || !collide(g, o, shown, o.shown))) g.shown = shown;
    }
  }
  return groups.map(({ members, lng, lat, shown }) => ({ places: members.map((m) => m.place), lng, lat, shown }));
}
