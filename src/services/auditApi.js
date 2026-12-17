import { apiRequest, withQuery } from './apiClient';
export const auditApi = {
  list: ({ q, before } = {}) => apiRequest(withQuery('/audit-log', { q, before, limit: 100 }))
};
