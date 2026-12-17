import { apiRequest } from './apiClient';
const withQuery = (path, query) => {
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v)).toString();
  return qs ? `${path}?${qs}` : path;
};
export const auditApi = {
  list: ({ q, before } = {}) => apiRequest(withQuery('/audit-log', { q, before, limit: 100 }))
};
