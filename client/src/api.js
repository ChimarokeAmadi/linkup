// Small wrapper around fetch for the Express API. The login cookie is sent automatically.
// Throws an ApiError with the server's message (and per-field errors) when a request fails.
export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection.", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // No JSON body on a 5xx means the API itself didn't answer (e.g. it isn't running).
    if (!data && res.status >= 500) throw new ApiError("Can't reach the server. Please try again in a moment.", res.status);
    throw new ApiError(data?.error || 'Something went wrong', res.status, data?.fields);
  }
  return data;
}
