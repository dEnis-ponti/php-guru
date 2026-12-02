// src/data/api.js — обёртки над мини-API dev-server (scripts/dev-api.js)

async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  let data = null;
  try {
    data = await res.json();
  } catch (_) {
    // не JSON — оставляем null
  }
  if (!res.ok) {
    const msg = (data && (data.error || data.message)) || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

export const api = {
  status: () => request('/api/status'),

  getRoadmap: () => request('/api/roadmap'),
  saveRoadmap: (roadmap) =>
    request('/api/roadmap', { method: 'PUT', body: JSON.stringify(roadmap) }),

  createLesson: ({ title, topic, contentHTML, notes }) =>
    request('/api/lessons', {
      method: 'POST',
      body: JSON.stringify({ title, topic, contentHTML, notes }),
    }),

  chat: ({ lessonNumber, messages }) =>
    request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ lessonNumber, messages }),
    }),

  getKeys: () => request('/api/keys'),
  saveKeys: (keys) =>
    request('/api/keys', { method: 'POST', body: JSON.stringify(keys) }),

  backup: () => request('/api/backup', { method: 'POST', body: '{}' }),
  backups: () => request('/api/backups'),

  reindex: () => request('/api/reindex', { method: 'POST', body: '{}' }),
};
