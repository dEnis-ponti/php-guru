// src/screens/lessons.js — экран уроков: code.mu + YouTube-курс (переключатель источника)
import { getLessons, getYtLessons, getRoadmap, topicOrder, getCompleted, toggleCompleted, progressKey } from '../data/store.js';

const wampVH = 'http://php-guru';

const SOURCES = {
  codemu: { label: '📘 code.mu', indexDir: 'lessons', pad: 2 },
  youtube: { label: '▶️ YouTube', indexDir: 'lessons-yt', pad: 3 },
};

export default async function renderLessons(root, openRef) {
  root.innerHTML = `
    <nav id="sidebar">
      <h2>Содержание</h2>
      <div class="source-toggle" id="source-toggle"></div>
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
  const toggleEl = root.querySelector('#source-toggle');

  // Источник: из открытого урока, из localStorage, по умолчанию code.mu
  let source = 'codemu';
  if (String(openRef || '').startsWith('yt:')) source = 'youtube';
  else if (!openRef) source = localStorage.getItem('lessonSource') || 'codemu';

  const [codemuLessons, ytLessons, roadmap] = await Promise.all([
    getLessons(),
    getYtLessons().catch(() => []),
    getRoadmap().catch(() => null),
  ]);

  function lessonsOf(src) {
    return src === 'youtube' ? ytLessons : codemuLessons;
  }

  // Порядок тем: code.mu — из roadmap, YouTube — порядок секций в outline
  function orderedTopics(src, grouped) {
    if (src === 'youtube') return Object.keys(grouped); // уже в порядке outline
    const order = topicOrder(codemuLessons, roadmap);
    return Object.keys(grouped).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }

  function renderToggle() {
    toggleEl.innerHTML = Object.entries(SOURCES)
      .map(([key, s]) => `<button class="source-btn ${key === source ? 'active' : ''}" data-source="${key}">${s.label}</button>`)
      .join('');
    toggleEl.querySelectorAll('.source-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        source = btn.dataset.source;
        localStorage.setItem('lessonSource', source);
        renderToggle();
        renderList();
        lessonViewEl.innerHTML = '<h1>Выберите урок</h1><p>Нажмите на урок в левой панели, чтобы начать.</p>';
      });
    });
  }

  function renderList() {
    const lessons = lessonsOf(source);
    const done = getCompleted();

    const grouped = lessons.reduce((acc, lesson) => {
      if (!acc[lesson.topic]) acc[lesson.topic] = [];
      acc[lesson.topic].push(lesson);
      return acc;
    }, {});

    lessonListEl.innerHTML = orderedTopics(source, grouped).map((topic) => {
      const id = topic.toLowerCase().replace(/[^a-zа-яё0-9]+/giu, '-');
      const lessonsHTML = grouped[topic]
        .map((lesson) => {
          const key = progressKey(lesson);
          const isDone = done.has(key);
          const label = lesson.code
            ? `<strong>${lesson.code}</strong> ${escapeHtml(lesson.title)}`
            : `<strong>${String(lesson.number).padStart(2, '0')}</strong> ${lesson.title || '<<БЕЗ НАЗВАНИЯ>>'}`;
          return `
            <li class="lesson-item">
              <a href="#/lessons/${key}" data-ref="${key}">
                <span class="lesson-done ${isDone ? 'done' : ''}" data-done-key="${key}" title="Отметить пройденным">${isDone ? '✔' : '○'}</span>
                ${label}
              </a>
            </li>
          `;
        })
        .join('');

      return `
        <li class="topic-item">
          <div class="topic-toggle" data-topic="${id}" data-name="${topic}">${topic} ▼</div>
          <ul class="lesson-sublist" id="topic-${id}" style="display: none;">${lessonsHTML}</ul>
        </li>
      `;
    }).join('');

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

    lessonListEl.querySelectorAll('a[data-ref]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        loadLesson(link.dataset.ref);
      });
    });

    lessonListEl.querySelectorAll('.lesson-done').forEach((mark) => {
      mark.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleCompleted(mark.dataset.doneKey);
        renderList();
        highlightActive();
      });
    });
  }

  function highlightActive() {
    const lastRef = localStorage.getItem('lastLessonRef');
    lessonListEl.querySelectorAll('a[data-ref]').forEach((a) => a.classList.remove('active'));
    const activeLink = lessonListEl.querySelector(`a[data-ref="${CSS.escape(lastRef || '')}"]`);
    if (activeLink) {
      activeLink.classList.add('active');
      activeLink.scrollIntoView({ block: 'nearest' });
    }
  }

  // Загрузка конкретного урока (ref: "5" или "yt:5")
  async function loadLesson(ref) {
    const lesson = lessonsOf(source).find((l) => progressKey(l) === String(ref));
    if (!lesson) return;

    localStorage.setItem('lastLessonRef', String(ref));
    localStorage.setItem('lastLessonId', lesson.number); // legacy
    history.replaceState(null, null, `#/lessons/${ref}`);

    lessonViewEl.innerHTML = '';

    const titleEl = document.createElement('h1');
    titleEl.textContent = lesson.code
      ? `${lesson.code}. ${lesson.title}`
      : `${String(lesson.number).padStart(2, '0')}. ${lesson.title}`;
    lessonViewEl.appendChild(titleEl);

    const key = progressKey(lesson);
    const done = getCompleted().has(key);
    const meta = document.createElement('p');
    meta.className = 'lesson-meta';
    const srcLabel = lesson.source === 'youtube' ? '▶️ Смотреть на YouTube' : '→ Урок на code.mu';
    meta.innerHTML = `
      <small><a href="${lesson.url}" target="_blank">${srcLabel}</a></small>
      <small><a href="#/chat/${key}">🤖 Обсудить с тьютором</a></small>
      <button class="btn-done" id="btn-toggle-done">${done ? '✔ Пройдено' : 'Отметить пройденным'}</button>
    `;
    lessonViewEl.appendChild(meta);
    meta.querySelector('#btn-toggle-done').addEventListener('click', (e) => {
      const nowDone = toggleCompleted(key);
      e.target.textContent = nowDone ? '✔ Пройдено' : 'Отметить пройденным';
      renderList();
    });

    // YouTube: встроенный плеер
    if (lesson.source === 'youtube' && lesson.videoId) {
      const playerWrap = document.createElement('div');
      playerWrap.className = 'yt-player';
      const duration = lesson.duration
        ? `<p class="yt-duration">⏱ ${Math.floor(lesson.duration / 60)} мин ${lesson.duration % 60} сек</p>`
        : '';
      playerWrap.innerHTML = `
        <iframe src="https://www.youtube-nocookie.com/embed/${lesson.videoId}"
          title="${escapeHtml(lesson.title)}" frameborder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen loading="lazy"></iframe>
        ${duration}
      `;
      lessonViewEl.appendChild(playerWrap);
    }

    const contentDiv = document.createElement('div');
    contentDiv.className = 'lesson-content';
    if (lesson.contentHTML) {
      contentDiv.innerHTML = lesson.contentHTML;
    } else if (lesson.source === 'youtube') {
      contentDiv.innerHTML = '<p><em>Транскрипт этого ролика пока не выгружен. Смотрите видео; текст появится после выгрузки субтитров (scraper/youtube-subs + fetch-youtube-course).</em></p>';
    }
    lessonViewEl.appendChild(contentDiv);

    await loadExercises(lesson);
    highlightActive();
  }

  // Решения и заметки из папки урока
  async function loadExercises(lesson) {
    const pad = SOURCES[source].pad;
    const folder = `./${SOURCES[source].indexDir}/${String(lesson.number).padStart(pad, '0')}`;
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
          <div class="markdown-content notes-content">${renderMarkdown(text)}</div>
        `;
        exercisesContainer.appendChild(notesDiv);
      }
    } catch (_) {
      console.warn(`Не удалось загрузить notes.md для урока ${lesson.number}`);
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
          <a href="${filePath.replace(/\./, wampVH).replace(/\/(lessons[^/]*)\//, '/src/$1/').replace(/\.php$/, '')}" target="_blank" tabindex="1">Перейти к файлу решения &rarr;</a>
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

  // Мини-рендерер markdown для заметок: заголовки, списки, код-блоки, bold, inline code
  function renderMarkdown(text) {
    const lines = String(text).split('\n');
    const out = [];
    let inCode = false;
    let inList = false;
    const inline = (s) =>
      escapeHtml(s)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/^(— |- )/g, '');
    for (const raw of lines) {
      const line = raw.trimEnd();
      if (line.startsWith('```')) {
        if (inCode) { out.push('</code></pre>'); inCode = false; }
        else { out.push('<pre class="code-block"><code>'); inCode = true; }
        continue;
      }
      if (inCode) { out.push(escapeHtml(line) + '\n'); continue; }
      const h = line.match(/^(#{1,4})\s+(.*)/);
      if (h) {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push(`<h${h[1].length + 2}>${inline(h[2])}</h${h[1].length + 2}>`);
        continue;
      }
      const li = line.match(/^[-*]\s+(.*)/);
      if (li) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push(`<li>${inline(li[1])}</li>`);
        continue;
      }
      if (inList) { out.push('</ul>'); inList = false; }
      if (!line.trim()) continue;
      out.push(`<p>${inline(line)}</p>`);
    }
    if (inCode) out.push('</code></pre>');
    if (inList) out.push('</ul>');
    return out.join('');
  }

  renderToggle();
  renderList();

  // Открыть урок: из параметра роута, последний просмотренный или первый
  const lessons = lessonsOf(source);
  const lastRef = localStorage.getItem('lastLessonRef');
  if (openRef && lessons.some((l) => progressKey(l) === String(openRef))) {
    loadLesson(openRef);
  } else if (lessons.some((l) => progressKey(l) === lastRef)) {
    loadLesson(lastRef);
  } else if (lessons.length > 0) {
    loadLesson(progressKey(lessons[0]));
  }
}
