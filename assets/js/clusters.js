// Which pins stand alone and which stand together in a bunch, measured on the screen. Pure, no map library.

/** Two pins stay apart down to this distance (px). Their heads are 24 px wide, so both croissants still show. */
export const PIN_GAP = 16;
/** Zoom is rounded down to these steps, so groups hold still within a step. */
const STEP = 0.25;

/** A bunch shows at most this many pins; "+N" below it counts the rest. */
export const MAX_SHOWN = 9;
/** Bunches join when they would collide even showing only this many pins each. */
const MIN_SHOWN = 5;
const PIN = { w: 24, h: 33 };
/** The drawing size of the mini pins around the full one, and the size of the pin in it (px). */
export const MINI_BOX = 28;
const MINI = { w: 15, h: 21 };
const COUNT_HEIGHT = 15;
/** Where the tips of the mini pins go, in px from the tip of the full one (x right, y down), by how many there are. */
const FEET = [[-15, -1], [15, -1]];
const SIDES = [...FEET, [-16, -16], [16, -16]];
const WINGS = [[-28, -8], [28, -8]];
const SLOTS = {
  1: [[15, -1]],
  2: FEET,
  3: [...FEET, [0, -27]],
  4: SIDES,
  5: [...SIDES, [0, -27]],
  6: [...SIDES, [-8, -28], [8, -28]],
  7: [...SIDES, ...WINGS, [0, -27]],
  8: [...SIDES, ...WINGS, [-8, -28], [8, -28]],
};
/** Two neighbours may overlap by this much (px). */
const TOUCH = 4;

export const zoomStep = (zoom) => Math.floor(zoom / STEP) * STEP;

export const miniSlots = (shown) => SLOTS[shown - 1].map(([x, y]) => ({ x, y }));

const SIZES = Object.fromEntries([[1, PIN], ...Object.entries(SLOTS).map(([minis, slots]) => [Number(minis) + 1, {
  w: 2 * Math.max(...slots.map(([x]) => Math.abs(x))) + MINI.w,
  h: Math.max(PIN.h, ...slots.map(([, y]) => MINI.h - y)),
}])]);

/** The size of a bunch's pins in px. The full pin's tip is at the bottom centre. */
export const bunchSize = (shown) => SIZES[shown];

function project({ lng, lat }, zoom) {
  const size = 512 * 2 ** zoom;
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** A bunch stands where its best place is, so that pin holds still while others join and leave. */
function join(a, b) {
  const members = [...a.members, ...b.members].sort((m, n) => m.rank - n.rank);
  return { ...members[0], members };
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
 * Groups of places (given best first) at a zoom level, each { places, lng, lat, shown }, best first too. The closest two that are in each other's
 * way join first, until nothing is. Then every bunch shows as many pins as it has room for, up to MAX_SHOWN.
 */
export function groupPlaces(places, zoom) {
  const z = zoomStep(zoom);
  const groups = places.map((p, rank) => {
    const member = { place: p, rank, lng: p.lng, lat: p.lat, ...project(p, z) };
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
