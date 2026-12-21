import { API_BASE_URL } from './apiClient';

// Everything a shopper's page needs, in one answer that Vercel keeps for everyone. `old` says Vercel gave a
// copy past its time and is fetching a new one. `fresh` skips Vercel's copy: today's prices and stock.
export async function readStorefront({ fresh = false } = {}) {
  const response = await fetch(`${API_BASE_URL}/storefront${fresh ? '?fresh=1' : ''}`, { credentials: 'omit' });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(payload?.data?.products)) throw new Error(`The shop could not be loaded (${response.status}).`);
  return { ...payload.data, old: response.headers.get('x-vercel-cache') === 'STALE' };
}
