const DEFAULT_PROD_API = import.meta.env.PROD ? 'https://expense-tracker-new-pnrm.onrender.com' : '';
const API_BASE = (import.meta.env.VITE_API_URL || DEFAULT_PROD_API).replace(/\/$/, '');

/**
 * Sends a JSON API request and normalizes backend error responses.
 */
async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data?.message || data?.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const authApi = {
  createAccount: (payload) => request('/api/auth/create-account', { method: 'POST', body: payload }),
  verifyOtp: (payload) => request('/api/auth/verify-otp', { method: 'POST', body: payload }),
  resendOtp: (payload) => request('/api/auth/resend-otp', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
};

export const budgetApi = {
  create: (token, payload) => request('/api/budget/budget', { method: 'POST', body: payload, token }),
  getByMonth: (token, month, year) =>
    request(`/api/budget/budget/month?month=${month}&year=${year}`, { token }),
  update: (token, id, payload) => request(`/api/budget/${id}`, { method: 'PUT', body: payload, token }),
  remove: (token, id) => request(`/api/budget/${id}`, { method: 'DELETE', token }),
};

export const expenseApi = {
  create: (token, payload) => request('/api/expense', { method: 'POST', body: payload, token }),
  update: (token, id, payload) => request(`/api/expense/${id}`, { method: 'PUT', body: payload, token }),
  getByMonth: (token, month, year) =>
    request(`/api/expense/month?month=${month}&year=${year}`, { token }),
  getByRange: (token, from, to) =>
    request(`/api/expense/range/${encodeURIComponent(from)}/${encodeURIComponent(to)}`, { token }),
  compareMonthly: (token, month, year) =>
    request(`/api/expense/month/compare?month=${month}&year=${year}`, { token }),
};

export const notificationApi = {
  list: (token) => request('/api/notifications', { token }),
  markRead: (token, id) => request(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PUT', token }),
  markAllRead: (token) => request('/api/notifications/read-all', { method: 'PUT', token }),
};
