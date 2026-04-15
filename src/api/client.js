const baseUrl = () =>
  (process.env.VUE_APP_API_BASE_URL || 'https://final-gs-africa.test/api').replace(/\/$/, '')

export class ApiError extends Error {
  constructor (message, status, body) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

function getToken () {
  return localStorage.getItem('gsafrica_token')
}

export async function apiRequest (path, options = {}) {
  const url = `${baseUrl()}${path.startsWith('/') ? path : `/${path}`}`
  const headers = {
    Accept: 'application/json',
    ...options.headers
  }

  let body = options.body
  if (body != null && typeof body === 'object' && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }

  const token = getToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(url, {
    ...options,
    headers,
    body
  })

  const text = await res.text()
  let json = null
  if (text) {
    try {
      json = JSON.parse(text)
    } catch {
      json = { raw: text }
    }
  }

  if (!res.ok) {
    const msg =
      (json && (json.message || json.error)) ||
      `Request failed (${res.status})`
    throw new ApiError(msg, res.status, json)
  }

  if (res.status === 204) {
    return null
  }

  return json
}

/** Laravel paginator or plain array */
export function unwrapData (payload) {
  if (payload == null) return []
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload.data)) return payload.data
  if (
    payload.data &&
    typeof payload.data === 'object' &&
    Array.isArray(payload.data.data)
  ) {
    return payload.data.data
  }
  return []
}

/**
 * Laravel paginator fields may be top-level or under `meta` (API resources).
 */
export function unwrapMeta (payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {}
  }
  const m =
    payload.meta && typeof payload.meta === 'object' ? payload.meta : payload
  return {
    currentPage: m.current_page ?? payload.current_page,
    lastPage: m.last_page ?? payload.last_page,
    total: m.total ?? payload.total,
    links: payload.links
  }
}

/**
 * Laravel paginated GET: fetches every page and concatenates `data`.
 * @param {string} path e.g. `/sites` or `/site-areas?site_id=1`
 */
export async function fetchAllPaginated (path) {
  const sep = path.includes('?') ? '&' : '?'
  const all = []
  let page = 1
  let lastPage = 1
  do {
    const json = await apiRequest(`${path}${sep}page=${page}`)
    const chunk = unwrapData(json)
    all.push(...chunk)
    lastPage = unwrapMeta(json).lastPage ?? 1
    page += 1
  } while (page <= lastPage && lastPage > 1)
  return all
}
