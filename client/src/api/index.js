import api from './client';

const data = (res) => res.data.data;

export const authApi = {
  register: (body) => api.post('/auth/register', body).then(data),
  login: (body) => api.post('/auth/login', body).then(data),
  me: () => api.get('/auth/me').then(data),
  logout: () => api.post('/auth/logout').then(data),
};

/** Drops empty values so the URL only contains active filters. */
function cleanParams(params = {}) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}

export const tasksApi = {
  list: (params) =>
    api.get('/tasks', { params: cleanParams(params) }).then((res) => ({
      tasks: res.data.data,
      pagination: res.data.meta.pagination,
    })),
  get: (id) => api.get(`/tasks/${id}`).then(data),
  create: (body) => api.post('/tasks', body).then(data),
  update: (id, body) => api.patch(`/tasks/${id}`, body).then(data),
  remove: (id) => api.delete(`/tasks/${id}`).then(data),
  categories: () => api.get('/tasks/categories').then(data),
};

export const dashboardApi = {
  stats: () => api.get('/dashboard/stats').then(data),
};

export const aiApi = {
  status: () => api.get('/ai/status').then(data),
  description: (body) => api.post('/ai/description', body).then(data),
  subtasks: (body) => api.post('/ai/subtasks', body).then(data),
};
