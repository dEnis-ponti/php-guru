// src/screens/roadmap.js — карта технологии в стиле roadmap.sh
// Вид по умолчанию: чистая карта (жёлтые узлы, пунктирные связи, попап по клику).
// «Редактировать» включает редактор: drag&drop, добавление узлов, связи, удаление.
import { api } from '../data/api.js';
import { getRoadmap, setRoadmapCache, getCompleted, getLessons } from '../data/store.js';

const NODE_W = 200;
const NODE_H = 56;
const SVG_W = 1600;
const SVG_H = 1200;

export default async function renderRoadmap(root) {
  root.innerHTML = `
    <main class="roadmap-screen">
      <div class="roadmap-head">
        <h2 class="roadmap-title">PHP Roadmap</h2>
        <p class="roadmap-subtitle">Пошаговый путь изучения PHP: от основ к практике</p>
      </div>
      <div class="roadmap-toolbar">
        <button id="rm-edit" class="btn">✏️ Редактировать</button>
        <span class="roadmap-edit-only" hidden>
          <button id="rm-add" class="btn">＋ Узел</button>
          <button id="rm-link" class="btn">🔗 Связать</button>
          <button id="rm-save" class="btn btn-primary">💾 Сохранить</button>
        </span>
      </div>
      <p class="roadmap-hint" id="rm-hint" hidden>
        Перетаскивайте узлы мышью. «Связать»: клик по первому узлу, затем по второму.
        Клик по линии — удалить связь. ПКМ по узлу — удалить.
      </p>
      <div class="roadmap-canvas-wrap">
        <svg id="rm-svg" viewBox="0 0 ${SVG_W} ${SVG_H}" xmlns="http://www.w3.org/2000/svg"></svg>
        <div id="rm-popup" class="rm-popup" hidden></div>
      </div>
      <div id="rm-status" class="roadmap-status"></div>
    </main>
  `;

  const svg = root.querySelector('#rm-svg');
  const statusEl = root.querySelector('#rm-status');
  const popupEl = root.querySelector('#rm-popup');
  const hintEl = root.querySelector('#rm-hint');
  const NS = 'http://www.w3.org/2000/svg';

  const roadmap = await getRoadmap(true);
  const lessons = await getLessons().catch(() => []);
  const done = getCompleted();

  // высота холста под самый нижний узел (вертикальная раскладка)
  const maxY = Math.max(0, ...roadmap.nodes.map((n) => n.y));
  const svgH = Math.max(SVG_H, maxY + NODE_H + 120);
  svg.setAttribute('viewBox', `0 0 ${SVG_W} ${svgH}`);

  // Прогресс по теме: доля пройденных уроков
  function topicProgress(topic) {
    const list = lessons.filter((l) => l.topic === topic);
    if (!list.length) return null;
    const passed = list.filter((l) => done.has(String(l.number))).length;
    return { passed, total: list.length };
  }

  let editMode = false;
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

  function hidePopup() {
    popupEl.hidden = true;
    popupEl.innerHTML = '';
  }

  function render() {
    svg.innerHTML = '';

    // --- связи (пунктирные, как на roadmap.sh) ---
    for (const edge of roadmap.edges) {
      const a = nodeById(edge.a);
      const b = nodeById(edge.b);
      if (!a || !b) continue;
      const line = el('line', {
        x1: a.x + NODE_W / 2, y1: a.y + NODE_H / 2,
        x2: b.x + NODE_W / 2, y2: b.y + NODE_H / 2,
        class: 'rm-edge',
      });
      if (editMode) {
        line.classList.add('rm-edge-editable');
        line.addEventListener('click', () => {
          roadmap.edges = roadmap.edges.filter((e) => e !== edge);
          markDirty();
          render();
        });
      }
      svg.appendChild(line);
    }

    // --- узлы ---
    for (const node of roadmap.nodes) {
      const g = el('g', {
        class: `rm-node ${node.custom ? 'rm-node-custom' : 'rm-node-primary'}`,
        transform: `translate(${node.x}, ${node.y})`,
      });

      // жёсткая чёрная тень слева-снизу (фирменный стиль roadmap.sh)
      g.appendChild(el('rect', { width: NODE_W, height: NODE_H, rx: 4, class: 'rm-shadow' }));
      const rect = el('rect', { width: NODE_W, height: NODE_H, rx: 4, class: 'rm-rect' });
      g.appendChild(rect);

      if (linkSource === node.id) rect.classList.add('rm-selected');

      const progress = node.topic ? topicProgress(node.topic) : null;
      const complete = progress && progress.total > 0 && progress.passed === progress.total;

      const title = el('text', { x: NODE_W / 2, y: progress && !node.custom ? 23 : NODE_H / 2 + 5, class: 'rm-node-title' });
      title.textContent = truncate(node.title, 24);
      g.appendChild(title);

      if (progress && !node.custom) {
        // полоса прогресса в нижней части узла
        const barW = NODE_W - 24;
        const fillW = Math.round((barW * progress.passed) / progress.total);
        g.appendChild(el('rect', { x: 12, y: NODE_H - 16, width: barW, height: 6, rx: 3, class: 'rm-progress-bg' }));
        if (fillW > 0) {
          g.appendChild(el('rect', { x: 12, y: NODE_H - 16, width: fillW, height: 6, rx: 3, class: 'rm-progress-fill' }));
        }
        const sub = el('text', { x: NODE_W / 2, y: 40, class: 'rm-node-sub' });
        sub.textContent = `${progress.passed}/${progress.total}`;
        g.appendChild(sub);
      }
      if (complete) {
        const check = el('text', { x: 14, y: 24, class: 'rm-node-check' });
        check.textContent = '✔';
        g.appendChild(check);
      }

      // --- поведение ---
      if (editMode) {
        g.classList.add('rm-node-editable');
        g.addEventListener('pointerdown', (ev) => startDrag(ev, node, g));
        g.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          if (!confirm(`Удалить узел «${node.title}» и его связи?`)) return;
          roadmap.nodes = roadmap.nodes.filter((n) => n.id !== node.id);
          roadmap.edges = roadmap.edges.filter((e) => e.a !== node.id && e.b !== node.id);
          markDirty();
          render();
        });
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
      } else {
        // режим просмотра: клик открывает карточку темы
        g.addEventListener('click', () => showPopup(node));
      }

      svg.appendChild(g);
    }
  }

  // --- попап темы (в стиле карточки roadmap.sh) ---
  function showPopup(node) {
    if (!node.topic) {
      popup(node, `<h4>${escapeHtml(node.title)}</h4><p class="rm-popup-note">Свой узел без привязанных уроков.</p>`);
      return;
    }
    const list = lessons.filter((l) => l.topic === node.topic);
    const items = list.slice(0, 8).map((l) => {
      const isDone = done.has(String(l.number));
      return `<a class="rm-popup-lesson ${isDone ? 'done' : ''}" href="#/lessons/${l.number}">
        <span class="rm-popup-check">${isDone ? '✔' : '○'}</span>${escapeHtml(truncate(l.title, 40))}</a>`;
    }).join('');
    popup(node, `
      <h4>${escapeHtml(node.title)}</h4>
      ${items || '<p class="rm-popup-note">Уроки темы не найдены.</p>'}
      ${list.length > 8 ? `<p class="rm-popup-note">и ещё ${list.length - 8}…</p>` : ''}
      <div class="rm-popup-actions">
        <a href="#/lessons" class="btn btn-small">📖 Все уроки</a>
        <a href="#/chat" class="btn btn-small">🤖 Тьютор</a>
      </div>
    `);
  }

  function popup(node, html) {
    popupEl.innerHTML = html + '<button class="rm-popup-close" title="Закрыть">×</button>';
    popupEl.hidden = false;
    const wrap = popupEl.parentElement; // .roadmap-canvas-wrap — скролл-контейнер
    const rect = svg.getBoundingClientRect();
    // svg — прямой ребёнок wrap, поэтому координаты контента совпадают с его пикселями
    const px = ((node.x + NODE_W + 16) / SVG_W) * rect.width;
    const py = (node.y / svgH) * rect.height;
    // держим попап в видимой области скролла, рядом с узлом
    const minLeft = wrap.scrollLeft + 8;
    const maxLeft = wrap.scrollLeft + wrap.clientWidth - 300;
    const minTop = wrap.scrollTop + 8;
    const maxTop = wrap.scrollTop + wrap.clientHeight - 220;
    popupEl.style.left = Math.max(minLeft, Math.min(px, Math.max(minLeft, maxLeft))) + 'px';
    popupEl.style.top = Math.max(minTop, Math.min(py, Math.max(minTop, maxTop))) + 'px';
    popupEl.querySelector('.rm-popup-close').addEventListener('click', hidePopup);
  }

  function startDrag(ev, node, g) {
    if (linkMode) return;
    ev.preventDefault();
    hidePopup();
    const pt = svgPoint(ev);
    const dx = pt.x - node.x;
    const dy = pt.y - node.y;

    function move(e2) {
      const p = svgPoint(e2);
      node.x = Math.round(Math.max(0, Math.min(SVG_W - NODE_W, p.x - dx)));
      node.y = Math.round(Math.max(0, Math.min(svgH - NODE_H, p.y - dy)));
      g.setAttribute('transform', `translate(${node.x}, ${node.y})`);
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
      svg.insertBefore(line, svg.firstChild);
    }
  }

  function svgPoint(ev) {
    const rect = svg.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * SVG_W,
      y: ((ev.clientY - rect.top) / rect.height) * svgH,
    };
  }

  function truncate(s, n) {
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // --- кнопки ---
  const editBtn = root.querySelector('#rm-edit');
  const editOnly = root.querySelector('.roadmap-edit-only');
  editBtn.addEventListener('click', () => {
    editMode = !editMode;
    linkMode = false;
    linkSource = null;
    editOnly.hidden = !editMode;
    hintEl.hidden = !editMode;
    editBtn.classList.toggle('btn-primary', editMode);
    editBtn.textContent = editMode ? '✔ Готово' : '✏️ Редактировать';
    statusEl.textContent = editMode
      ? 'Режим редактирования'
      : dirty ? 'Есть несохранённые изменения' : '';
    hidePopup();
    render();
  });

  editOnly.querySelector('#rm-add').addEventListener('click', () => {
    const title = prompt('Название нового узла:');
    if (!title) return;
    const id = `custom-${Date.now()}`;
    roadmap.nodes.push({ id, title, topic: null, x: 60, y: 60, custom: true });
    markDirty();
    render();
  });

  const linkBtn = editOnly.querySelector('#rm-link');
  linkBtn.addEventListener('click', () => {
    linkMode = !linkMode;
    linkSource = null;
    linkBtn.classList.toggle('btn-primary', linkMode);
    statusEl.textContent = linkMode
      ? 'Режим связывания: кликните два узла'
      : dirty ? 'Есть несохранённые изменения' : '';
    render();
  });

  editOnly.querySelector('#rm-save').addEventListener('click', async () => {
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

  // клик по пустому месту закрывает попап
  svg.addEventListener('click', (ev) => {
    if (ev.target === svg) hidePopup();
  });

  render();

  // предупреждение при уходе с несохранёнными правками
  return () => {
    if (dirty && !confirm('Roadmap изменён, но не сохранён. Уйти без сохранения?')) {
      location.hash = '#/roadmap';
    }
  };
}
