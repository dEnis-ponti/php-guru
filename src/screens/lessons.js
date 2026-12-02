// src/screens/lessons.js — экран уроков (группировка по темам из roadmap)
import { getLessons, getRoadmap, topicOrder, getCompleted, toggleCompleted } from '../data/store.js';

const wampVH = 'http://php-guru';

export default async function renderLessons(root, openLessonId) {
  root.innerHTML = `
    <nav id="sidebar">
      <h2>Содержание</h2>
      <ul id="lesson-list"></ul>
    </nav>
    <main id="content">
      <div id="lesson-view">
        <h1>Выберите урок</h1>
        <p>Нажмите на урок в левой панели, чтобы начать.</p>
      </div>
    </main>
  `;

  const lessonListEl = root.querySelector('#lesson-list');
  const lessonViewEl = root.querySelector('#lesson-view');

  const [lessons, roadmap] = await Promise.all([
    getLessons(),
    getRoadmap().catch(() => null), // roadmap не критичен
  ]);

  const order = topicOrder(lessons, roadmap);

  // Группируем уроки по topic
  const grouped = lessons.reduce((acc, lesson) => {
    if (!acc[lesson.topic]) acc[lesson.topic] = [];
    acc[lesson.topic].push(lesson);
    return acc;
  }, {});

  const sortedTopics = Object.keys(grouped).sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  function renderList() {
    const done = getCompleted();

    lessonListEl.innerHTML = sortedTopics.map((topic) => {
      const id = topic.toLowerCase().replace(/\s+/g, '-');
      const lessonsHTML = grouped[topic]
        .map((lesson) => {
          const isDone = done.has(Number(lesson.number));
          return `
            <li class="lesson-item">
              <a href="#/lessons/${lesson.number}" data-id="${lesson.number}">
                <span class="lesson-done ${isDone ? 'done' : ''}" data-done-id="${lesson.number}" title="Отметить пройденным">${isDone ? '✔' : '○'}</span>
                <strong>${String(lesson.number).padStart(2, '0')}</strong> ${lesson.title || '<<БЕЗ НАЗВАНИЯ>>'}
              </a>
            </li>
          `;
        })
        .join('');

      return `
        <li class="topic-item">
          <div class="topic-toggle" data-topic="${id}" data-name="${topic}">
            ${topic} ▼
          </div>
          <ul class="lesson-sublist" id="topic-${id}" style="display: none;">
            ${lessonsHTML}
          </ul>
        </li>
      `;
    }).join('');

    // Раскрытие тем
    lessonListEl.querySelectorAll('.topic-toggle').forEach((toggle) => {
      const originalName = toggle.dataset.name;
      toggle.addEventListener('click', function () {
        const sublist = document.getElementById(`topic-${this.dataset.topic}`);
        const isHidden = sublist.style.display === 'none';
        sublist.style.display = isHidden ? 'block' : 'none';
        this.textContent = `${originalName} ${isHidden ? '▲' : '▼'}`;
      });
      toggle.textContent = `${originalName} ▼`;
    });

    // Клики по урокам
    lessonListEl.querySelectorAll('a[data-id]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        loadLesson(link.dataset.id);
      });
    });

    // Отметки «пройдено»
    lessonListEl.querySelectorAll('.lesson-done').forEach((mark) => {
      mark.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleCompleted(mark.dataset.doneId);
        renderList();
        highlightActive();
      });
    });
  }

  function highlightActive() {
    const lastId = localStorage.getItem('lastLessonId');
    lessonListEl.querySelectorAll('#lesson-list a').forEach((a) => a.classList.remove('active'));
    const activeLink = lessonListEl.querySelector(`#lesson-list a[data-id="${lastId}"]`);
    if (activeLink) {
      activeLink.classList.add('active');
      activeLink.scrollIntoView({ block: 'nearest' });
    }
  }

  // Загрузка конкретного урока
  async function loadLesson(id) {
    const lesson = lessons.find((l) => l.number == id);
    if (!lesson) return;

    localStorage.setItem('lastLessonId', id);
    history.replaceState(null, null, `#/lessons/${id}`);

    lessonViewEl.innerHTML = '';

    const titleEl = document.createElement('h1');
    titleEl.textContent = `${String(lesson.number).padStart(2, '0')}. ${lesson.title}`;
    lessonViewEl.appendChild(titleEl);

    const meta = document.createElement('p');
    meta.className = 'lesson-meta';
    const done = getCompleted().has(Number(id));
    meta.innerHTML = `
      <small><a href="${lesson.url}" target="_blank">→ Урок на code.mu</a></small>
      <small><a href="#/chat/${id}">🤖 Обсудить с тьютором</a></small>
      <button class="btn-done" id="btn-toggle-done">${done ? '✔ Пройдено' : 'Отметить пройденным'}</button>
    `;
    lessonViewEl.appendChild(meta);
    meta.querySelector('#btn-toggle-done').addEventListener('click', (e) => {
      const nowDone = toggleCompleted(id);
      e.target.textContent = nowDone ? '✔ Пройдено' : 'Отметить пройденным';
      renderList();
    });

    const contentDiv = document.createElement('div');
    contentDiv.innerHTML = lesson.contentHTML;
    lessonViewEl.appendChild(contentDiv);

    await loadExercises(id);
    highlightActive();
  }

  // Решения и заметки из папки урока
  async function loadExercises(id) {
    const folder = `./lessons/${String(id).padStart(2, '0')}`;
    const exercisesFolder = `${folder}/exercises`;
    const notesPath = `${folder}/notes.md`;

    const exercisesContainer = document.createElement('div');
    exercisesContainer.innerHTML = '<h2>Решения упражнений</h2>';

    try {
      const response = await fetch(notesPath);
      if (response.ok) {
        const text = await response.text();
        const notesDiv = document.createElement('div');
        notesDiv.className = 'notes';
        notesDiv.innerHTML = `
          <h3>Заметки к уроку</h3>
          <div class="markdown-content">
            <pre><code>${escapeHtml(text)}</code></pre>
          </div>
        `;
        exercisesContainer.appendChild(notesDiv);
      }
    } catch (_) {
      console.warn(`Не удалось загрузить notes.md для урока ${id}`);
    }

    for (let i = 1; ; i++) {
      const filePath = `${exercisesFolder}/${i}.php`;
      try {
        const response = await fetch(filePath);
        if (!response.ok) break;
        const code = await response.text();
        const exerciseDiv = document.createElement('div');
        exerciseDiv.className = 'exercise';
        exerciseDiv.innerHTML = `
          <h3>Задача ${i}</h3>
          <a href="${filePath.replace(/\./, wampVH).replace('/lessons/', '/src/lessons/').replace(/\.php$/, '')}" target="_blank" tabindex="1">Перейти к файлу решения &rarr;</a>
          <pre class="code-block"><code>${escapeHtml(code)}</code></pre>
        `;
        exercisesContainer.appendChild(exerciseDiv);
      } catch (_) {
        break;
      }
    }

    if (exercisesContainer.children.length === 1) {
      exercisesContainer.innerHTML += '<p><em>Пока нет решений. Добавьте файлы 1.php, 2.php... в папку exercises.</em></p>';
    }

    lessonViewEl.appendChild(exercisesContainer);
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  renderList();

  // Открыть урок: из параметра роута, последний просмотренный или первый
  const lastId = localStorage.getItem('lastLessonId');
  if (openLessonId && lessons.some((l) => l.number == openLessonId)) {
    loadLesson(openLessonId);
  } else if (lessons.some((l) => l.number == lastId)) {
    loadLesson(lastId);
  } else if (lessons.length > 0) {
    loadLesson(lessons[0].number);
  }
}
