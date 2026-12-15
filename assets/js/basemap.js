// The Bureau's basemap: MapLibre GL drawing OpenFreeMap vector tiles in our own style (assets/map/style.json).
import * as maplibregl from '../vendor/maplibre/maplibre-gl.mjs';
import { pinMetrics, pinSvg } from './icons.js';

export { maplibregl };

const STYLE_URL = new URL('../map/style.json', import.meta.url).href;

/** Street level. Framing never zooms closer than this. */
export const STREET_ZOOM = 14;

const MIN_ZOOM = -1.5;
const MAX_ZOOM = 18;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mercY = (lat) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
const latOf = (y) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

/**
 * Lets the whole world shrink below the map's height (a tall phone showing places on several continents),
 * so framing can fit every pin. The world is then free to sit anywhere inside the map, but never leaves it.
 */
function constrainTo(container) {
  return (lngLat, zoom) => {
    const z = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    const half = (container.clientHeight || 1) / (2 * 512 * 2 ** z);
    const y0 = mercY(clamp(lngLat.lat, -85.05, 85.05));
    // Larger world: keep it filling the map. Smaller world: keep it entirely inside the map.
    const y = half < 0.5 ? clamp(y0, half, 1 - half) : clamp(y0, 1 - half, half);
    return { center: new maplibregl.LngLat(lngLat.lng, clamp(latOf(clamp(y, 0.0001, 0.9999)), -85.05, 85.05)), zoom: z };
  };
}

export function createMap(container, { center = [10, 30], zoom = 0.6 } = {}) {
  const map = new maplibregl.Map({
    transformConstrain: constrainTo(container),
    container,
    style: STYLE_URL,
    center,
    zoom,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    attributionControl: { compact: false },
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  // Exposes the zoom level, e.g. for checks in the end-to-end tests.
  map.on('moveend', () => { container.dataset.zoom = map.getZoom().toFixed(2); });
  return map;
}

/** A place's pin, drawn for its grade. Options: muted draws it in greys, size overrides the grade's own size. */
export function gradeMarker(grade, options = {}) {
  const m = pinMetrics(grade, options.size);
  const el = document.createElement('div');
  el.className = 'pin';
  el.innerHTML = pinSvg(grade, options); // our own static SVG; no user text
  el.style.zIndex = String(m.zIndexOffset > 0 ? 3 : m.zIndexOffset < 0 ? 1 : 2);
  return new maplibregl.Marker({ element: el, anchor: 'top-left', offset: [-m.anchor[0], -m.anchor[1]] });
}

/** A small navy dot: "you are here", or a pin being placed. */
export function dotMarker(lngLat, map) {
  const el = document.createElement('span');
  el.className = 'map-dot';
  return new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(map);
}
