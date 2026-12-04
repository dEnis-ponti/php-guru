// src/data/store.js — кэш уроков и общие данные между экранами
import { api } from './api.js';

let lessonsCache = null;
let ytLessonsCache = null;
let roadmapCache = null;

export async function getLessons(force = false) {
  if (lessonsCache && !force) return lessonsCache;
  const res = await fetch('./lessons/_index.json');
  if (!res.ok) throw new Error('Не удалось загрузить lessons/_index.json');
  lessonsCache = await res.json();
  return lessonsCache;
}

export async function getYtLessons(force = false) {
  if (ytLessonsCache && !force) return ytLessonsCache;
  const res = await fetch('./lessons-yt/_index.json');
  if (!res.ok) throw new Error('Не удалось загрузить lessons-yt/_index.json');
  ytLessonsCache = await res.json();
  return ytLessonsCache;
}

// Универсальная ссылка на урок: 5 (code.mu) или "yt:5" (YouTube-курс)
export async function getLesson(ref) {
  if (String(ref).startsWith('yt:')) {
    const n = String(ref).slice(3);
    return (await getYtLessons()).find((l) => l.number == n) || null;
  }
  const lessons = await getLessons();
  return lessons.find((l) => l.number == ref) || null;
}

export async function getRoadmap(force = false) {
  if (roadmapCache && !force) return roadmapCache;
  roadmapCache = await api.getRoadmap();
  return roadmapCache;
}

export function setRoadmapCache(roadmap) {
  roadmapCache = roadmap;
}

export function invalidate() {
  lessonsCache = null;
  ytLessonsCache = null;
  roadmapCache = null;
}

// Ключ прогресса: "5" для code.mu, "yt:5" для YouTube-курса
export function progressKey(lesson) {
  return lesson.source === 'youtube' ? `yt:${lesson.number}` : String(lesson.number);
}

// Порядок тем для экрана уроков — из roadmap (по координатам узлов с темой),
// темы вне roadmap — в конец по алфавиту.
export function topicOrder(lessons, roadmap) {
  const topicSet = new Set(lessons.map((l) => l.topic));
  const fromRoadmap = (roadmap?.nodes || [])
    .filter((n) => n.topic && topicSet.has(n.topic))
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((n) => n.topic);
  const rest = [...topicSet]
    .filter((t) => !fromRoadmap.includes(t))
    .sort((a, b) => a.localeCompare(b));
  return [...new Set([...fromRoadmap, ...rest])];
}

// --- Прогресс (пройденные уроки) ---
const DONE_KEY = 'completedLessons';

export function getCompleted() {
  try {
    return new Set((JSON.parse(localStorage.getItem(DONE_KEY) || '[]')).map(String));
  } catch (_) {
    return new Set();
  }
}

export function toggleCompleted(key) {
  const done = getCompleted();
  key = String(key);
  if (done.has(key)) done.delete(key);
  else done.add(key);
  localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
  return done.has(key);
}
