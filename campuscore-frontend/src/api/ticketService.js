import { apiBaseUrl, http } from './http'

export function getTickets(params) {
  return http.get('/api/tickets', { params })
}

export function getMyTickets() {
  return http.get('/api/tickets/my')
}

/** Technicians: manager-approved work assigned to the current user (optional status filter). */
export function getAssignedToMeTickets(params) {
  return http.get('/api/tickets/assigned-to-me', { params })
}

export function getTicketById(id) {
  return http.get(`/api/tickets/${id}`)
}

/** Permanent delete (manager, admin, or ticket author on their own ticket). */
export function deleteTicket(id) {
  return http.delete(`/api/tickets/${id}`)
}

export function getTicketComments(ticketId) {
  return http.get(`/api/tickets/${ticketId}/comments`)
}

export function getTechnicians() {
  return http.get('/api/tickets/technicians')
}

/**
 * @param {FormData} formData  fields: resourceId, category, description, optional priority, optional images[]
 */
/**
 * Do not set Content-Type manually — multipart needs a `boundary=…` that only the
 * browser/axios can add when you send a FormData body.
 */
export function createTicketForm(formData) {
  return http.post('/api/tickets/form', formData, {
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  })
}

export function updateTicketStatus(id, payload) {
  return http.put(`/api/tickets/${id}/status`, payload)
}

export function updateTicketResolution(id, payload) {
  return http.put(`/api/tickets/${id}/resolution`, payload)
}

export function assignTicket(id, technicianUserId) {
  return http.put(`/api/tickets/${id}/assign`, { technicianUserId })
}

/** Manager/admin: OPEN → IN_PROGRESS (APPROVE) or REJECTED (REJECT). */
export function setManagerApproval(id, decision) {
  return http.post(`/api/tickets/${id}/manager-approval`, { decision })
}

export function addTicketComment(ticketId, text) {
  return http.post(`/api/tickets/${ticketId}/comments`, { body: text })
}

/**
 * Fetch file bytes (images) for ticket attachments. Uses native `fetch` — more reliable
 * for binary data than axios + blob in some environments.
 * @param {string} downloadPath e.g. /api/tickets/{id}/attachments/{id}
 */
export async function fetchAttachmentBlobPath(downloadPath) {
  if (!downloadPath) {
    throw new Error('Missing attachment path')
  }
  const p = String(downloadPath).replace(/^https?:\/\/[^/]+/i, '')
  const rel = p.startsWith('/') ? p : `/${p}`
  // Same rules as axios: empty base = relative URL (Vite dev proxy) or set absolute API origin.
  const base = (apiBaseUrl && String(apiBaseUrl).length > 0) ? String(apiBaseUrl).replace(/\/$/, '') : ''
  const url = base ? `${base}${rel}` : rel
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('cc_token') : null
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
  if (!res.ok) {
    const text = await res.text()
    let msg = `Could not load photo (${res.status})`
    try {
      const j = JSON.parse(text)
      if (j && typeof j.message === 'string') msg = j.message
    } catch {
      if (text) msg = text.length > 200 ? text.slice(0, 200) : text
    }
    throw new Error(msg)
  }
  return await res.blob()
}
