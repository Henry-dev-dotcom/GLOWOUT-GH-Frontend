import { apiRequest, withQuery } from './apiClient';
export const customerApi = {
  list: (params = {}) => apiRequest(withQuery('/customers', params)),
  get: (id) => apiRequest(`/customers/${id}`),
  update: (id, payload) => apiRequest(`/customers/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  // a data request that reached the shop: a copy of everything held, or erasing the person
  exportData: (id) => apiRequest(`/customers/${id}/export`),
  erase: (id) => apiRequest(`/customers/${id}/erase`, { method: 'POST', body: JSON.stringify({ confirm: 'ERASE' }) })
};
