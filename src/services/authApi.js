import { apiRequest } from './apiClient';
export const authApi = {
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  google: (credential) => apiRequest('/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  profile: () => apiRequest('/auth/me'),
  updateProfile: (payload) => apiRequest('/auth/me', { method: 'PATCH', body: JSON.stringify(payload) }),
  logout: (device) => apiRequest('/auth/logout', { method: 'POST', body: JSON.stringify({ device }) }),
  requestPasswordReset: (email) => apiRequest('/auth/request-password-reset', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (token, newPassword) => apiRequest('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword }) }),
  changePassword: (payload) => apiRequest('/auth/change-password', { method: 'POST', body: JSON.stringify(payload) }),
  verifyEmail: (token) => apiRequest('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }),
  resendVerification: () => apiRequest('/auth/resend-verification', { method: 'POST' }),
  changeEmail: (payload) => apiRequest('/auth/change-email', { method: 'POST', body: JSON.stringify(payload) }),
  myData: () => apiRequest('/auth/my-data'),
  deleteAccount: (payload) => apiRequest('/auth/delete-account', { method: 'POST', body: JSON.stringify(payload) }),
  confirmEmailChange: (token) => apiRequest('/auth/confirm-email-change', { method: 'POST', body: JSON.stringify({ token }) })
};
