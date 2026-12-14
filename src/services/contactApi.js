import { apiRequest } from './apiClient';

export const contactApi = {
  submit: (payload) => apiRequest('/contact', { method: 'POST', body: JSON.stringify(payload) }),
  list: () => apiRequest('/contact'),
  update: (id, status) => apiRequest(`/contact/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  remove: (id) => apiRequest(`/contact/${id}`, { method: 'DELETE' })
};
