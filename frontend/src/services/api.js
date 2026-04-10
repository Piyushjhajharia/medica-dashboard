import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:8000/api/v1',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export const login = (email, password) => {
  const form = new URLSearchParams()
  form.append('username', email)
  form.append('password', password)
  return api.post('/auth/login', form, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
}

export const register = (data) => api.post('/auth/register', data)
export const getMe = () => api.get('/users/me')

export const getPatients = (params) => {
  const { tags, ...rest } = params
  const queryParts = []
  Object.entries(rest).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      queryParts.push(`${k}=${encodeURIComponent(v)}`)
    }
  })
  if (tags && tags.length > 0) {
    tags.forEach(t => queryParts.push(`tags=${encodeURIComponent(t)}`))
  }
  const queryString = queryParts.join('&')
  return api.get(`/patients${queryString ? '?' + queryString : ''}`)
}

export const getPatient = (id) => api.get(`/patients/${id}`)
export const createPatient = (data) => api.post('/patients', data)
export const updatePatient = (id, data) => api.put(`/patients/${id}`, data)
export const deletePatient = (id) => api.delete(`/patients/${id}`)

export const uploadMedia = (patientId, file) => {
  const form = new FormData()
  form.append('file', file)
  return api.post(`/patients/${patientId}/media`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export const getPatientMedia = (patientId) =>
  api.get(`/patients/${patientId}/media`)

export const getMediaStatus = (patientId, mediaId) =>
  api.get(`/patients/${patientId}/media/${mediaId}/status`)

export const getMediaFileUrl = (patientId, mediaId) =>
  `http://localhost:8000/api/v1/patients/${patientId}/media/${mediaId}/file`

export const getThumbnailUrl = (patientId, mediaId) =>
  `http://localhost:8000/api/v1/patients/${patientId}/media/${mediaId}/thumbnail`

export default api