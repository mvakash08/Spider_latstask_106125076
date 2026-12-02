// One small wrapper around fetch: adds the token, parses JSON, throws readable errors.
const TOKEN_KEY = 'spiderforms.token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

async function request(method, url, body) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const isFormData = body instanceof FormData;
  if (body && !isFormData) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`/api${url}`, { method, headers, body: isFormData ? body : body && JSON.stringify(body) });
  } catch {
    throw new Error('Cannot reach the server. Check that the backend is running.');
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    // An expired or revoked session sends the user back to the login page.
    if (response.status === 401 && token) window.dispatchEvent(new Event('session-expired'));
    throw new Error(data.message || `Request failed (${response.status}).`);
  }
  if (response.status === 204) return null;
  return response.headers.get('content-type')?.includes('application/json') ? response.json() : response.blob();
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body),
  put: (url, body) => request('PUT', url, body),
  patch: (url, body) => request('PATCH', url, body),
  delete: (url) => request('DELETE', url),
};

// Documents need the token, so they are fetched first and then saved by the browser.
export async function downloadDocument(doc) {
  const blob = await api.get(`/documents/${doc._id}/download`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = doc.originalName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
