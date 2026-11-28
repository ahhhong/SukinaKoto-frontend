const adminPath = '/api/admin'
const sessionPath = `${adminPath}/session`

export class AdminApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function request(path, { method = 'GET', data, file, csrfToken, signal } = {}) {
  const headers = { Accept: 'application/json' }
  if (data) headers['Content-Type'] = 'application/json'
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken

  const response = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: file || (data && JSON.stringify(data)),
    signal
  })

  if (response.status === 204) return null
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new AdminApiError(response.status, result?.error?.message || '请求暂时无法完成')
  }
  return response.json()
}

export async function getAdminSession(signal) {
  try {
    return await request(sessionPath, { signal })
  } catch (failure) {
    if (failure.status === 401) return null
    throw failure
  }
}

export function loginAdmin(username, password) {
  return request(sessionPath, { method: 'POST', data: { username, password } })
}

export function logoutAdmin(csrfToken) {
  return request(sessionPath, { method: 'DELETE', csrfToken })
}

export function getSiteAnalytics(days, signal) {
  return request(`${adminPath}/analytics?${new URLSearchParams({ days })}`, { signal })
}

export function listAdminPosts({ page, status, categoryId }, signal) {
  const params = new URLSearchParams({ page, pageSize: 10 })
  if (status) params.set('status', status)
  if (categoryId) params.set('categoryId', categoryId)
  return request(`${adminPath}/posts?${params}`, { signal })
}

export function listCategories(signal) {
  return request('/api/categories', { signal })
}

function postPath(id) {
  return `${adminPath}/posts/${encodeURIComponent(id)}`
}

export async function getAdminPost(id, signal) {
  const { post } = await request(postPath(id), { signal })
  return post
}

export async function saveAdminPost(id, data, csrfToken) {
  const { post } = await request(id ? postPath(id) : `${adminPath}/posts`, {
    method: id ? 'PATCH' : 'POST', data, csrfToken
  })
  return post
}

export function deleteAdminPost(id, csrfToken) {
  return request(postPath(id), { method: 'DELETE', csrfToken })
}

export async function uploadAdminAttachment(id, attachmentFile, csrfToken) {
  const file = new FormData()
  file.append('file', attachmentFile)
  const result = await request(`${postPath(id)}/attachments`, { method: 'POST', file, csrfToken })
  return result.attachment
}
