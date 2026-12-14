// Public configuration. Nothing in this file is secret: the repository is public.
export const CONFIG = {
  // URL of the Bureau gatekeeper (Cloudflare Worker), e.g. "https://bic-gatekeeper.<account>.workers.dev".
  // Also add its origin to connect-src in the Content-Security-Policy in index.html.
  WORKER_URL: '',

  // Google Maps Embed API key. Public by design: restricted to the Maps Embed API and this site's domain.
  // Leave empty to hide the map preview in the logging form.
  EMBED_KEY: '',

  // How the inspector confirms a bakery name that only Google knows: 'type' (types it himself) or 'one-tap'.
  // Stays 'type' until the owner confirms otherwise (see DECISIONS.md).
  NAME_CONFIRMATION_MODE: 'type',

  // CARTO basemap key (public, free for non-commercial use). Empty: standard OpenStreetMap tiles, desaturated.
  CARTO_KEY: '',
};
