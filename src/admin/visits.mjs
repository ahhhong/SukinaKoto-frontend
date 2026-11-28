const visitorKey = 'hong.analytics.visitor'
const visitorPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i
let visitorId
let lastVisit

function getVisitorId() {
  if (visitorId) return visitorId
  try {
    const stored = localStorage.getItem(visitorKey)
    if (visitorPattern.test(stored)) return (visitorId = stored)
  } catch {
    // Storage can be disabled. Keep the random ID for this page load in that case.
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  visitorId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`

  try {
    localStorage.setItem(visitorKey, visitorId)
  } catch {
    // The in-memory ID still deduplicates visits during the current page load.
  }
  return visitorId
}

export function recordSiteVisit(page, detail = '') {
  const visit = `${page}:${detail}`
  if (visit === lastVisit) return
  lastVisit = visit
  if (!page || !window.crypto?.getRandomValues) return

  void fetch('/api/visits', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    keepalive: true,
    body: JSON.stringify({ page, visitorId: getVisitorId() })
  }).catch(() => {})
}
