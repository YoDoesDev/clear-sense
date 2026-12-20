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
    throw new Error(result.message || 'Server error ' + response.status);
  }
  return result;
}
