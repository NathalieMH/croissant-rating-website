// Which pins stand alone and which stand together in a bunch, measured on the screen. Pure, no map library.

/** Two pins stay apart down to this distance (px). Their heads are 24 px wide, so both croissants still show. */
export const PIN_GAP = 16;

/** A bunch shows at most this many pins; "+N" below it counts the rest. */
export const MAX_SHOWN = 9;
/** A crowded bunch shows fewer pins, but never fewer than this. */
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

/** Whether the drawing of a bunch covers the spot of `m`, so that a pin of its own there would be lost in it. */
function covers(leader, m, shown) {
  const x = m.x - leader.x;
  const y = m.y - leader.y;
  if (Math.hypot(x, y) < PIN_GAP) return true;
  if (shown < 3) return false;
  const inside = (pin, tip) => Math.abs(x - tip.x) <= pin.w / 2 && y <= tip.y && y >= tip.y - pin.h;
  return inside(PIN, { x: 0, y: 0 }) || miniSlots(shown).some((tip) => inside(MINI, tip));
}

/** The others that stand in the leader's bunch. Fewer members make a smaller bunch, which may cover fewer of them. */
function membersOf(leader, others) {
  let members = others;
  for (;;) {
    const shown = Math.min(members.length + 1, MAX_SHOWN);
    const covered = members.filter((m) => covers(leader, m, shown));
    if (covered.length === members.length) return members;
    members = covered;
  }
}

function collide(a, b, shownA) {
  const sizeA = SIZES[shownA];
  const sizeB = SIZES[b.shown];
  const bottom = (g, shown) => g.y + (shown < g.members.length ? COUNT_HEIGHT : 0);
  return Math.abs(a.x - b.x) < (sizeA.w + sizeB.w) / 2 - TOUCH
    && Math.min(bottom(a, shownA), bottom(b, b.shown)) - Math.max(a.y - sizeA.h, b.y - sizeB.h) > TOUCH;
}

/**
 * Groups of places (given best first) at a zoom level, each { places, lng, lat, shown }, best first too. Every
 * bunch stands at its best place, so that pin holds still, and holds only places whose own spot it covers.
 * It shows as many pins as it has room for, up to MAX_SHOWN.
 */
export function groupPlaces(places, zoom) {
  let left = places.map((place) => ({ place, ...project(place, zoom) }));
  const groups = [];
  while (left.length) {
    const [leader, ...others] = left;
    const members = membersOf(leader, others);
    const taken = new Set(members);
    groups.push({ x: leader.x, y: leader.y, members: [leader, ...members], shown: Math.min(members.length + 1, MIN_SHOWN) });
    left = others.filter((m) => !taken.has(m));
  }
  // One more pin each in turn, so neighbours share the room between them.
  for (let shown = MIN_SHOWN + 1; shown <= MAX_SHOWN; shown++) {
    for (const g of groups) {
      if (g.members.length >= shown && groups.every((o) => o === g || !collide(g, o, shown))) g.shown = shown;
    }
  }
  return groups.map(({ members, shown }) => ({ places: members.map((m) => m.place), lng: members[0].place.lng, lat: members[0].place.lat, shown }));
}
