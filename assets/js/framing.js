// Map framing: which longitudes to draw places at, and which bounds to fit. Pure, no map library.

/** Minimum half-size of a frame, in degrees of latitude (about 450 m: a few city blocks). */
export const MIN_HALF_SPAN = 0.004;
export const PAD_RATIO = 0.2;

/**
 * Chooses whether to shift western longitudes by +360 so that places on both sides of the
 * date line (e.g. Japan and the US) are framed across the Pacific when that is narrower.
 * Returns the longitude offset to add to negative longitudes (0 or 360).
 */
export function datelineShift(points) {
  if (points.length < 2) return 0;
  const lngs = points.map((p) => p.lng);
  const spanPlain = Math.max(...lngs) - Math.min(...lngs);
  const shifted = lngs.map((l) => (l < 0 ? l + 360 : l));
  const spanShifted = Math.max(...shifted) - Math.min(...shifted);
  return spanShifted < spanPlain ? 360 : 0;
}

export function displayLng(lng, shift) {
  return shift && lng < 0 ? lng + shift : lng;
}

/**
 * Bounds to fit for the given points: [[south, west], [north, east]], grown by 20% on every side
 * and never smaller than a few city blocks. Returns null for no points.
 */
export function frameBounds(points, shift = datelineShift(points)) {
  if (!points.length) return null;
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => displayLng(p.lng, shift));
  let s = Math.min(...lats);
  let n = Math.max(...lats);
  let w = Math.min(...lngs);
  let e = Math.max(...lngs);
  const midLat = (s + n) / 2;
  const lngScale = 1 / Math.max(0.2, Math.cos((midLat * Math.PI) / 180));
  if (n - s < 2 * MIN_HALF_SPAN) {
    s = midLat - MIN_HALF_SPAN;
    n = midLat + MIN_HALF_SPAN;
  }
  if (e - w < 2 * MIN_HALF_SPAN * lngScale) {
    const mid = (w + e) / 2;
    w = mid - MIN_HALF_SPAN * lngScale;
    e = mid + MIN_HALF_SPAN * lngScale;
  }
  const padLat = (n - s) * PAD_RATIO;
  const padLng = (e - w) * PAD_RATIO;
  return [
    [Math.max(-85, s - padLat), w - padLng],
    [Math.min(85, n + padLat), e + padLng],
  ];
}
