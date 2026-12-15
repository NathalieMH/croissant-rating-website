// Map framing: which longitudes to draw places at, and which bounds to fit. Pure, no map library.

/** Minimum half-size of a frame, in degrees of latitude (about 450 m: a few city blocks). */
export const MIN_HALF_SPAN = 0.004;
export const PAD_RATIO = 0.2;
/** A city is framed at least this large (half-size in degrees of latitude, about 5 km), so the whole city shows. */
export const CITY_HALF_SPAN = 0.045;

/** Continent frames [west, south, east, north]: the continent itself, not every far-flung island or territory. */
export const CONTINENT_BOUNDS = {
  europe: [-25, 34, 45, 71.5],
  asia: [25, -11, 150, 56],
  africa: [-18, -35, 52, 38],
  'north-america': [-170, 7, -52, 72],
  'south-america': [-82, -56, -34, 13],
  oceania: [112, -48, 180, 0],
  antarctica: [-180, -85, 180, -60],
};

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
 * Bounds to fit for the given points: [[south, west], [north, east]], grown by `pad` (20%) on every side
 * and never smaller than `minHalfSpan` (a few city blocks). Returns null for no points.
 */
export function frameBounds(points, shift = datelineShift(points), { pad = PAD_RATIO, minHalfSpan = MIN_HALF_SPAN } = {}) {
  if (!points.length) return null;
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => displayLng(p.lng, shift));
  let s = Math.min(...lats);
  let n = Math.max(...lats);
  let w = Math.min(...lngs);
  let e = Math.max(...lngs);
  const midLat = (s + n) / 2;
  const lngScale = 1 / Math.max(0.2, Math.cos((midLat * Math.PI) / 180));
  if (n - s < 2 * minHalfSpan) {
    s = midLat - minHalfSpan;
    n = midLat + minHalfSpan;
  }
  if (e - w < 2 * minHalfSpan * lngScale) {
    const mid = (w + e) / 2;
    w = mid - minHalfSpan * lngScale;
    e = mid + minHalfSpan * lngScale;
  }
  const padLat = (n - s) * pad;
  const padLng = (e - w) * pad;
  return [
    [Math.max(-85, s - padLat), w - padLng],
    [Math.min(85, n + padLat), e + padLng],
  ];
}

const corners = ([w, s, e, n]) => [{ lat: s, lng: w }, { lat: n, lng: e }];

/**
 * What the map frames for the place filters (city, countries, continent), whatever the other filters are:
 * the whole region, even where nothing has been inspected. Without a place filter: every place on the map.
 * places: all mappable places; countryBounds: { ISO code: [west, south, east, north] }.
 * Returns bounds as frameBounds does, or null to keep the current view.
 */
export function regionFrame(filters, places, countryBounds) {
  const countries = (filters.countries || []).filter((c) => countryBounds[c]);
  if (filters.city) {
    const inCity = places.filter((p) => p.city === filters.city && (!filters.countries?.length || filters.countries.includes(p.country)));
    if (inCity.length) return frameBounds(inCity, undefined, { minHalfSpan: CITY_HALF_SPAN });
  }
  if (countries.length) {
    // Several countries: their outlines together, and whatever lies between them.
    return frameBounds(countries.flatMap((c) => corners(countryBounds[c])), undefined, { pad: 0.05 });
  }
  if (filters.continent && CONTINENT_BOUNDS[filters.continent]) {
    return frameBounds(corners(CONTINENT_BOUNDS[filters.continent]), 0, { pad: 0.03 });
  }
  return frameBounds(places);
}
