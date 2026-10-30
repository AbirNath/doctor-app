import axios from 'axios';

const API = axios.create({
  baseURL: 'http://localhost:5000/api',
  withCredentials: true,
});

export const authAPI = {
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
  logout: () => API.post('/auth/logout'),
  getMe: () => API.get('/auth/me'),
  changePassword: (data) => API.put('/auth/change-password', data),
  forgotPassword: (data) => API.post('/auth/forgot-password', data),
};

export const userAPI = {
  updateProfile: (data) => API.put('/users/profile', data),
};

export const doctorAPI = {
  getAll: (params) => API.get('/doctors', { params }),
  getById: (id) => API.get(`/doctors/${id}`),
  getMyProfile: () => API.get('/doctors/my-profile'),
  updateMyProfile: (data) => API.put('/doctors/my-profile', data),
};

export const appointmentAPI = {
  book: (data) => API.post('/appointments', data),
  getMyAppointments: () => API.get('/appointments/my-appointments'),
  getDoctorAppointments: () => API.get('/appointments/doctor-appointments'),
  getAll: () => API.get('/appointments/all'),
  updateStatus: (id, status, reason) => API.put(`/appointments/${id}/status`, { status, reason }),
  cancel: (id, reason) => API.put(`/appointments/${id}/cancel`, { reason }),
};

export const applicationAPI = {
  submit: (data) => API.post('/applications', data),
  getMyApplication: () => API.get('/applications/my-application'),
  getAll: () => API.get('/applications/all'),
  approve: (id, data) => API.put(`/applications/${id}/approve`, data),
  reject: (id, data) => API.put(`/applications/${id}/reject`, data),
};

export const notificationAPI = {
  get: () => API.get('/notifications'),
  markRead: (id) => API.put(`/notifications/${id}/read`),
  markAllRead: () => API.put('/notifications/read-all'),
};

export default API;
