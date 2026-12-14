import { t } from '../i18n.js';

/** A user-facing message for a failed request. */
export function errorMessage(e) {
  const d = t();
  if (!e) return d.genericError;
  if (e.code === 'worker_not_configured') return d.workerMissing;
  if (e.status === 401) return d.sessionExpired;
  if (e.status === 429) return d.rateLimited;
  if (e.code === 'conflict') return d.conflictError;
  if (e.code === 'future_date') return d.futureDate;
  return d.genericError;
}
