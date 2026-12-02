// src/screens/roadmap.js — редактор карты технологии (SVG, drag&drop, связи)
import { api } from '../data/api.js';
import { getRoadmap, setRoadmapCache, getCompleted, getLessons } from '../data/store.js';

const NODE_W = 220;
const NODE_H = 56;
const SVG_W = 1600;
const SVG_H = 1200;

export default async function renderRoadmap(root) {
  root.innerHTML = `
    <main class="roadmap-screen">
      <div class="roadmap-toolbar">
        <h2>🗺️ Roadmap</h2>
        <div class="roadmap-actions">
          <button id="rm-add" class="btn">＋ Узел</button>
          <button id="rm-link" class="btn">🔗 Связать</button>
          <button id="rm-save" class="btn btn-primary">💾 Сохранить</button>
        </div>
      </div>
      <p class="roadmap-hint">
        Перетаскивайте узлы мышью. «Связать»: клик по первому узлу, затем по второму.
        Клик по линии — удалить связь. Двойной клик по теме — открыть её уроки. ПКМ по узлу — удалить.
      </p>
      <div class="roadmap-canvas-wrap">
        <svg id="rm-svg" viewBox="0 0 ${SVG_W} ${SVG_H}" xmlns="http://www.w3.org/2000/svg"></svg>
      </div>
      <div id="rm-status" class="roadmap-status"></div>
    </main>
  `;

  const svg = root.querySelector('#rm-svg');
  const statusEl = root.querySelector('#rm-status');
  const NS = 'http://www.w3.org/2000/svg';

  const roadmap = await getRoadmap(true);
  const lessons = await getLessons().catch(() => []);
  const done = getCompleted();

  // Прогресс по теме: доля пройденных уроков
  function topicProgress(topic) {
    const list = lessons.filter((l) => l.topic === topic);
    if (!list.length) return null;
    const passed = list.filter((l) => done.has(Number(l.number))).length;
    return { passed, total: list.length };
  }

  let linkMode = false;
  let linkSource = null;
  let dirty = false;

  const nodeById = (id) => roadmap.nodes.find((n) => n.id === id);

  function el(tag, attrs = {}) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  }

  function markDirty() {
    dirty = true;
    statusEl.textContent = 'Есть несохранённые изменения';
  }

  function render() {
    svg.innerHTML = '';

    // --- связи ---
    for (const edge of roadmap.edges) {
      const a = nodeById(edge.a);
      const b = nodeById(edge.b);
      if (!a || !b) continue;
      const line = el('line', {
        x1: a.x + NODE_W / 2, y1: a.y + NODE_H / 2,
        x2: b.x + NODE_W / 2, y2: b.y + NODE_H / 2,
        class: 'rm-edge',
      });
      line.addEventListener('click', () => {
        roadmap.edges = roadmap.edges.filter((e) => e !== edge);
        markDirty();
        render();
      });
      svg.appendChild(line);
    }

    // --- узлы ---
    for (const node of roadmap.nodes) {
      const g = el('g', { class: `rm-node ${node.custom ? 'rm-node-custom' : ''}`, transform: `translate(${node.x}, ${node.y})` });

      const rect = el('rect', { width: NODE_W, height: NODE_H, rx: 10 });
      g.appendChild(rect);

      if (linkSource === node.id) rect.classList.add('rm-selected');

      const title = el('text', { x: NODE_W / 2, y: 24, class: 'rm-node-title' });
      title.textContent = truncate(node.title, 26);
      g.appendChild(title);

      const sub = el('text', { x: NODE_W / 2, y: 44, class: 'rm-node-sub' });
      const progress = node.topic ? topicProgress(node.topic) : null;
      sub.textContent = node.custom
        ? 'свой узел'
        : progress
          ? `${node.topic} · ${progress.passed}/${progress.total}`
          : node.topic || '';
      g.appendChild(sub);

      // drag
      g.addEventListener('pointerdown', (ev) => startDrag(ev, node, g));
      // двойной клик → уроки темы
      g.addEventListener('dblclick', () => {
        if (node.topic) location.hash = '#/lessons';
      });
      // ПКМ → удалить
      g.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        if (!confirm(`Удалить узел «${node.title}» и его связи?`)) return;
        roadmap.nodes = roadmap.nodes.filter((n) => n.id !== node.id);
        roadmap.edges = roadmap.edges.filter((e) => e.a !== node.id && e.b !== node.id);
        markDirty();
        render();
      });
      // клик в режиме связывания
      g.addEventListener('click', () => {
        if (!linkMode) return;
        if (!linkSource) {
          linkSource = node.id;
        } else if (linkSource !== node.id) {
          const exists = roadmap.edges.some(
            (e) => (e.a === linkSource && e.b === node.id) || (e.a === node.id && e.b === linkSource)
          );
          if (!exists) {
            roadmap.edges.push({ a: linkSource, b: node.id });
            markDirty();
          }
          linkSource = null;
        }
        render();
      });

      svg.appendChild(g);
    }
  }

  function startDrag(ev, node, g) {
    if (linkMode) return; // в режиме связывания не таскаем
    ev.preventDefault();
    const pt = svgPoint(ev);
    const dx = pt.x - node.x;
    const dy = pt.y - node.y;

    function move(e2) {
      const p = svgPoint(e2);
      node.x = Math.round(Math.max(0, Math.min(SVG_W - NODE_W, p.x - dx)));
      node.y = Math.round(Math.max(0, Math.min(SVG_H - NODE_H, p.y - dy)));
      g.setAttribute('transform', `translate(${node.x}, ${node.y})`);
      // линии перерисуем дёшево: только связанные с узлом
      redrawEdges();
    }
    function up() {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      markDirty();
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function redrawEdges() {
    svg.querySelectorAll('.rm-edge').forEach((l) => l.remove());
    for (const edge of roadmap.edges) {
      const a = nodeById(edge.a);
      const b = nodeById(edge.b);
      if (!a || !b) continue;
      const line = el('line', {
        x1: a.x + NODE_W / 2, y1: a.y + NODE_H / 2,
        x2: b.x + NODE_W / 2, y2: b.y + NODE_H / 2,
        class: 'rm-edge',
      });
      line.addEventListener('click', () => {
        roadmap.edges = roadmap.edges.filter((e) => e !== edge);
        markDirty();
        render();
      });
      // линии должны быть под узлами
      svg.insertBefore(line, svg.firstChild);
    }
  }

  function svgPoint(ev) {
    const rect = svg.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * SVG_W,
      y: ((ev.clientY - rect.top) / rect.height) * SVG_H,
    };
  }

  function truncate(s, n) {
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  // --- кнопки ---
  root.querySelector('#rm-add').addEventListener('click', () => {
    const title = prompt('Название нового узла:');
    if (!title) return;
    const id = `custom-${Date.now()}`;
    roadmap.nodes.push({ id, title, topic: null, x: 60, y: 60, custom: true });
    markDirty();
    render();
  });

  const linkBtn = root.querySelector('#rm-link');
  linkBtn.addEventListener('click', () => {
    linkMode = !linkMode;
    linkSource = null;
    linkBtn.classList.toggle('btn-primary', linkMode);
    statusEl.textContent = linkMode
      ? 'Режим связывания: кликните два узла'
      : dirty ? 'Есть несохранённые изменения' : '';
    render();
  });

  root.querySelector('#rm-save').addEventListener('click', async () => {
    statusEl.textContent = 'Сохраняю…';
    try {
      await api.saveRoadmap(roadmap);
      setRoadmapCache(roadmap);
      dirty = false;
      statusEl.textContent = `Сохранено (${new Date().toLocaleTimeString()})`;
    } catch (err) {
      statusEl.textContent = `Ошибка сохранения: ${err.message}`;
    }
  });

  render();

  // предупреждение при уходе с несохранёнными правками
  return () => {
    if (dirty && !confirm('Roadmap изменён, но не сохранён. Уйти без сохранения?')) {
      location.hash = '#/roadmap';
    }
  };
}
