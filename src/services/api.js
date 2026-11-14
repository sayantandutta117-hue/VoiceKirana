export class ApiError extends Error {
  constructor(message, status = 500, detail = null, technicalMessage = '') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.technicalMessage = technicalMessage || message;
  }
}

let inMemoryCsrfToken = '';
let unauthorizedListener = null;

export function setCsrfToken(token) {
  inMemoryCsrfToken = typeof token === 'string' ? token : '';
}

export function clearCsrfToken() {
  inMemoryCsrfToken = '';
}

export function onApiUnauthorized(listener) {
  unauthorizedListener = typeof listener === 'function' ? listener : null;
  return () => {
    if (unauthorizedListener === listener) {
      unauthorizedListener = null;
    }
  };
}

function readCookie(name) {
  if (typeof document === 'undefined' || !document.cookie) return '';
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length));
      } catch {
        return trimmed.slice(prefix.length);
      }
    }
  }
  return '';
}

export function getCsrfToken() {
  return inMemoryCsrfToken || readCookie('vk_csrf');
}

function mapFriendlyErrorMessage(status, rawMessage, path) {
  const pathStr = String(path);
  const isVoice = pathStr.includes('/api/voice/');
  const isAuth = pathStr.includes('/api/auth/');

  if (isAuth) {
    if (status === 429) {
      return rawMessage || 'Too many attempts. Please wait a few minutes and try again.';
    }
    if (status === 401 || status === 403 || status === 409 || status === 422) {
      return rawMessage || 'Authentication request failed. Please check your details and try again.';
    }
  }

  if (status === 401) {
    return isVoice
      ? 'Please sign in to record or transcribe voice entries.'
      : 'Your session has expired. Please sign in again.';
  }
  if (status === 403) {
    return isVoice
      ? 'Voice transcription could not verify your session or Gnani authorization. Refresh and try again.'
      : 'Security check failed. Please refresh the page and try again.';
  }
  if (status === 429) {
    return 'Too many requests at once. Please wait a moment and try again.';
  }
  if (status === 503) {
    return isVoice
      ? 'Gnani speech service is not configured on this server yet. You can still add entries manually.'
      : 'The ledger service is temporarily unavailable. Please try again shortly.';
  }
  if (status === 504) {
    return 'The voice service took too long to respond. Try recording a shorter clip.';
  }
  if (status >= 500) {
    return 'The server encountered an unexpected issue. Your saved data is safe—please retry in a moment.';
  }
  return rawMessage || 'Something went wrong while completing your request.';
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
  const isPublicAuth = path === '/api/auth/login' || path === '/api/auth/register';

  const headers = new Headers(options.headers || {});
  if (isMutating && !isPublicAuth) {
    const token = getCsrfToken();
    if (token && !headers.has('X-CSRF-Token')) {
      headers.set('X-CSRF-Token', token);
    }
  }

  let response;
  try {
    response = await fetch(path, {
      ...options,
      credentials: 'include',
      headers,
    });
  } catch (networkErr) {
    console.error(`[VoiceKirana API] Network failure on ${path}:`, networkErr);
    throw new ApiError(
      'Unable to reach the VoiceKirana server. Please ensure the backend service is running and try again.',
      0,
      null,
      networkErr?.message || 'Network error'
    );
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  } else if (typeof response.text === 'function') {
    const text = await response.text();
    payload = text ? { message: text } : null;
  }

  if (!response.ok) {
    let rawMessage = `Request failed (${response.status})`;
    if (payload) {
      if (typeof payload.detail === 'string') {
        rawMessage = payload.detail;
      } else if (payload.detail && typeof payload.detail === 'object') {
        if (Array.isArray(payload.detail) && payload.detail[0]?.msg) {
          rawMessage = payload.detail[0].msg;
        } else if (payload.detail.message) {
          rawMessage = payload.detail.message;
        }
      } else if (payload.message) {
        rawMessage = payload.message;
      }
    }

    if (response.status === 401 && !isPublicAuth) {
      clearCsrfToken();
      if (unauthorizedListener && path !== '/api/auth/me') {
        unauthorizedListener();
      }
    }

    console.error(`[VoiceKirana API] HTTP ${response.status} on ${path}: ${rawMessage}`);
    const friendlyMessage = mapFriendlyErrorMessage(response.status, rawMessage, path);
    throw new ApiError(friendlyMessage, response.status, payload, rawMessage);
  }

  if (payload && typeof payload.csrf_token === 'string') {
    setCsrfToken(payload.csrf_token);
  }

  return payload;
}

export const api = {
  getHealth(checkGnani = false) {
    return request(`/api/health?check_gnani=${checkGnani ? 'true' : 'false'}`);
  },

  async getCurrentUser() {
    const data = await request('/api/auth/me');
    if (data?.csrf_token) setCsrfToken(data.csrf_token);
    return data;
  },

  async register({ shopkeeper_name, shop_name, email, password }) {
    const data = await request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shopkeeper_name, shop_name, email, password }),
    });
    if (data?.csrf_token) setCsrfToken(data.csrf_token);
    return data;
  },

  async login({ email, password }) {
    const data = await request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (data?.csrf_token) setCsrfToken(data.csrf_token);
    return data;
  },

  async logout() {
    try {
      return await request('/api/auth/logout', { method: 'POST' });
    } finally {
      clearCsrfToken();
    }
  },

  async transcribeAudio(audioBlob, language = 'indic-auto') {
    const formData = new FormData();
    const ext = audioBlob?.type?.includes('wav')
      ? 'wav'
      : audioBlob?.type?.includes('ogg')
      ? 'ogg'
      : 'webm';
    formData.append('audio_file', audioBlob, `voice_entry.${ext}`);
    formData.append('language', language);

    return request('/api/voice/transcribe', {
      method: 'POST',
      body: formData,
    });
  },

  extractTransaction(transcript, language = 'en-IN') {
    return request('/api/voice/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript, language }),
    });
  },

  getTransactions(filters = {}) {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.transaction_type) params.set('transaction_type', filters.transaction_type);
    if (filters.category) params.set('category', filters.category);
    if (filters.start_date) params.set('start_date', filters.start_date);
    if (filters.end_date) params.set('end_date', filters.end_date);
    const qs = params.toString();
    return request(`/api/transactions${qs ? `?${qs}` : ''}`);
  },

  createTransaction(data) {
    return request('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  updateTransaction(id, data) {
    return request(`/api/transactions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  deleteTransaction(id) {
    return request(`/api/transactions/${id}`, {
      method: 'DELETE',
    });
  },

  deleteAllTransactions() {
    return request('/api/transactions/all?confirm=true', {
      method: 'DELETE',
    });
  },

  getBudgets() {
    return request('/api/budgets');
  },

  createBudget(data) {
    return request('/api/budgets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  updateBudget(id, data) {
    return request(`/api/budgets/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  deleteBudget(id) {
    return request(`/api/budgets/${id}`, {
      method: 'DELETE',
    });
  },

  getDashboardSummary() {
    return request('/api/dashboard/summary');
  },

  getAnalyticsSummary(filters = {}) {
    const params = new URLSearchParams();
    if (filters.start_date) params.set('start_date', filters.start_date);
    if (filters.end_date) params.set('end_date', filters.end_date);
    const qs = params.toString();
    return request(`/api/analytics/summary${qs ? `?${qs}` : ''}`);
  },
};
