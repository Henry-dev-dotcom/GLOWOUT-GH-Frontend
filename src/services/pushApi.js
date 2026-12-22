import { apiRequest } from './apiClient.js';
const post = (path, body) => apiRequest(path, { method: 'POST', body: JSON.stringify(body) });
export const pushApi = {
  key: () => apiRequest('/push/key'),
  on: (payload) => post('/push', payload),
  off: (payload) => post('/push/off', payload),
  test: (endpoint) => post('/push/test', { endpoint })
};
