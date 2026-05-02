import { http } from './http'

export function getAllResources(params) {
  return http.get('/api/resources', { params })
}

export function getResourceById(id) {
  return http.get(`/api/resources/${id}`)
}

export function createResource(data) {
  return http.post('/api/admin/resources', data)
}

export function updateResource(id, data) {
  return http.put(`/api/admin/resources/${id}`, data)
}

export function deleteResource(id) {
  return http.delete(`/api/admin/resources/${id}`)
}
