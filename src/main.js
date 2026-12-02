// src/main.js — hash-роутер четырёх экранов
import renderLessons from './screens/lessons.js';
import renderRoadmap from './screens/roadmap.js';
import renderChat from './screens/chat.js';
import renderSettings from './screens/settings.js';

const root = document.getElementById('screen-root');

const routes = {
  roadmap: renderRoadmap,
  lessons: renderLessons,
  chat: renderChat,
  settings: renderSettings,
};

let currentUnmount = null;

function parseHash() {
  const hash = location.hash || '#/roadmap';

  // legacy: #lesson-42 → экран уроков с открытым уроком
  const legacy = hash.match(/^#lesson-(\d+)/);
  if (legacy) return { name: 'lessons', param: legacy[1] };

  const m = hash.match(/^#\/(\w+)(?:\/(.+))?/);
  if (m && routes[m[1]]) return { name: m[1], param: m[2] || null };
  return { name: 'roadmap', param: null };
}

async function route() {
  const { name, param } = parseHash();

  if (typeof currentUnmount === 'function') {
    try { currentUnmount(); } catch (_) { /* noop */ }
    currentUnmount = null;
  }

  root.innerHTML = '';
  document.querySelectorAll('.top-nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === name);
  });

  try {
    currentUnmount = await routes[name](root, param);
  } catch (err) {
    console.error(err);
    root.innerHTML = `
      <main class="screen-error">
        <h1>Экран «${name}» не загрузился</h1>
        <p>${String(err.message || err)}</p>
      </main>
    `;
  }
}

window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', route);
