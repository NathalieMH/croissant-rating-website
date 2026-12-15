// Public configuration. Nothing in this file is secret: the repository is public.
export const CONFIG = {
  // URL of the Bureau gatekeeper (Cloudflare Worker), e.g. "https://bic-gatekeeper.<account>.workers.dev".
  // Also add its origin to connect-src in the Content-Security-Policy in index.html.
  WORKER_URL: 'https://bic-gatekeeper.nathaliemh.workers.dev',
};
