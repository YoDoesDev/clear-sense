import { cfg } from './storage.js';

/**
 * Call the configured Clear Sense API and normalize transport and server errors.
 */
export async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(cfg().api.replace(/\/$/, '') + path, options);
  } catch {
    throw new Error('Cannot reach the backend. Is it running at ' + cfg().api + '?');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.status === 'error') {
    const fallback =
      response.status === 429
        ? 'Too many requests. Please wait a few minutes and try again.'
        : 'Server error ' + response.status;
    const err = new Error(result.error || result.message || fallback);
    err.status = response.status;
    throw err;
  }
  return result;
}
