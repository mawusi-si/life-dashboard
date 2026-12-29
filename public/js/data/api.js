export class ApiError extends Error {
  constructor(message, { status = 0, code, wait } = {}) {
    super(message);
    Object.assign(this, { status, code, wait });
  }
}

// status 0 means the server was not reached.
async function call(method, url, { json, body, type, raw, keepalive } = {}) {
  let res;
  try {
    res = await fetch(url, {
      method, keepalive, cache: 'no-store', credentials: 'same-origin',
      headers: json !== undefined ? { 'Content-Type': 'application/json' } : type ? { 'Content-Type': type } : {},
      body: json !== undefined ? JSON.stringify(json) : body,
    });
    if (res.ok) return raw ? await res.blob() : await res.json();
  } catch { throw new ApiError('No connection right now.'); }
  const answer = await res.json().catch(() => ({}));
  throw new ApiError(answer.error ?? 'Something went wrong.', { status: res.status, code: answer.code, wait: Number(res.headers.get('Retry-After')) || undefined });
}

export const api = {
  get: (url) => call('GET', url),
  post: (url, json = {}) => call('POST', url, { json }),
  records: (since) => call('GET', `/api/records?since=${since}`),
  save: (record, keepalive = false) => call('PUT', '/api/record', { json: record, keepalive }),
  addBlob: (body, type) => call('POST', '/api/blob', { body, type }),
  blob: (id) => call('GET', `/api/blob?id=${encodeURIComponent(id)}`, { raw: true }),
};
