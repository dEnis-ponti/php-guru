// src/main.js

// Импортируем RoadmapModule
import RoadmapModule from './roadmap/roadmap.js';

const lessonListEl = document.getElementById('lesson-list');
const lessonViewEl = document.getElementById('lesson-view');
const wampVH = 'http://php-guru';

let lessons = [];

// Загрузка списка уроков
async function loadLessons() {
  // ✅ Если уже загружен (например, roadmap) — используем
  if (window.lessons) {
    lessons = window.lessons;
    renderLessonList();
    return;
  }

  try {
    const response = await fetch('./lessons/_index.json');
    lessons = await response.json();
    
    // 🔥 Сохраняем глобально — для roadmap
    window.lessons = lessons;

    renderLessonList();
  } catch (err) {
    lessonViewEl.innerHTML = `
      <h1>Ошибка загрузки уроков</h1>
      <p>Убедитесь, что запущен dev-server или собран проект.</p>
    `;
    console.error(err);
  }
}


// Рендер списка уроков с группировкой по темам
function renderLessonList() {
  // Группируем уроки по topic
  const grouped = lessons.reduce((acc, lesson) => {
    if (!acc[lesson.topic]) acc[lesson.topic] = [];
    acc[lesson.topic].push(lesson);
    return acc;
  }, {});

  // Порядок тем
  const topicOrder = [
    'Основы',
    'Массивы',
    'Объекты',
    'Условия',
    'Циклы',
    'Многомерность',
    'Стандартные методы',
    'Пользовательские функции',
    'Перебирающие методы',
    'Оператор spread',
    'Оператор rest',
    'Деструктуризация',
    'Время',
    'Введение в DOM',
    'Формы',
    'Объект Event',
    'Контекст',
    'Таймеры',
    'Манипулирование элементами',
    'Практика',
    'Функции и DOM',
    'Модули через замыкания'
  ];

  // Сортируем темы
  const sortedTopics = Object.keys(grouped).sort((a, b) => {
    const indexA = topicOrder.indexOf(a);
    const indexB = topicOrder.indexOf(b);
    if (indexA === -1 && indexB === -1) return a.localeCompare(b);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  });

  // Формируем HTML
lessonListEl.innerHTML = sortedTopics.map(topic => {
  const id = topic.toLowerCase().replace(/\s+/g, '-');
  const lessonsHTML = grouped[topic]
    .map(lesson => `
      <li class="lesson-item">
        <a href="#" data-id="${lesson.number}">
          <strong>${String(lesson.number).padStart(2, '0')}</strong> ${lesson.title || '<<БЕЗ НАЗВАНИЯ>>'}
        </a>
      </li>
    `).join('');

  return `
    <li class="topic-item">
      <!-- 🔥 Добавлен data-name с оригинальным названием -->
      <div class="topic-toggle" data-topic="${id}" data-name="${topic}">
        ${topic} ▼
      </div>
      <ul class="lesson-sublist" id="topic-${id}" style="display: none;">
        ${lessonsHTML}
      </ul>
    </li>
  `;
}).join('');


// Обработчики кликов по темам
document.querySelectorAll('.topic-toggle').forEach(toggle => {
  const originalName = toggle.dataset.name; // ✅ Оригинал: "Введение в DOM"

  toggle.addEventListener('click', function () {
    const sublist = document.getElementById(`topic-${this.dataset.topic}`);
    const isHidden = sublist.style.display === 'none';
    sublist.style.display = isHidden ? 'block' : 'none';
    // ✅ Используем оригинальное название
    this.textContent = `${originalName} ${isHidden ? '▲' : '▼'}`;
  });

  // Инициализация
  toggle.textContent = `${originalName} ▼`;
});



  // Обработчики кликов по урокам
  document.querySelectorAll('#lesson-list a[data-id]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      const id = e.target.closest('a').dataset.id;
      loadLesson(id);
    });
  });

  // Автозагрузка первого урока или последнего просмотренного
   const lastId = localStorage.getItem('lastLessonId');
  const lastLesson = lessons.find(l => l.number == lastId);

  if (lastLesson) {
    loadLesson(lastLesson.number);
  } else if (lessons.length > 0) {
    loadLesson(lessons[0].number);
  }
}

// Загрузка конкретного урока
async function loadLesson(id) {
  const lesson = lessons.find(l => l.number == id);
  if (!lesson) return;

  // ✅ Сохраняем текущий урок в localStorage
  localStorage.setItem('lastLessonId', id);

  history.pushState(null, null, `#lesson-${id}`);

  lessonViewEl.innerHTML = '';

  const titleEl = document.createElement('h1');
  titleEl.textContent = `${String(lesson.number).padStart(2, '0')}. ${lesson.title}`;
  lessonViewEl.appendChild(titleEl);

  const sourceLink = document.createElement('p');
  sourceLink.innerHTML = `<small><a href="${lesson.url}" target="_blank">→ Перейти к уроку на code.mu</a></small>`;
  lessonViewEl.appendChild(sourceLink);

  const contentDiv = document.createElement('div');
  contentDiv.innerHTML = lesson.contentHTML;
  lessonViewEl.appendChild(contentDiv);

  await loadExercises(id);

  // Подсветка активного урока
  document.querySelectorAll('#lesson-list a').forEach(a => {
    a.classList.remove('active');
  });

  const activeLink = document.querySelector(`#lesson-list a[data-id="${id}"]`);
  if (activeLink) {
    activeLink.classList.add('active');
    activeLink.scrollIntoView({ block: 'nearest' });
  }
}

// Загрузка решений и заметок из папки урока
async function loadExercises(id) {
  const folder = `./lessons/${String(id).padStart(2, '0')}`;
  const exercisesFolder = `${folder}/exercises`;
  const notesPath = `${folder}/notes.md`;

  const exercisesContainer = document.createElement('div');
  exercisesContainer.innerHTML = '<h2>Решения упражнений</h2>';

  // --- Загрузка notes.md ---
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
  } catch (err) {
    console.warn(`Не удалось загрузить notes.md для урока ${id}`);
  }

  // --- Загрузка упражнений ---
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
        <a href="${filePath.replace(/\./, wampVH).replace('/lessons/', '/src/lessons/').replace(/\.php$/, '')}" target="_blank" tabindex="1">Перейти к файлу решения &rarr;</a>\n
        <pre class="code-block"><code>${escapeHtml(code)}</code></pre>
      `;
      exercisesContainer.appendChild(exerciseDiv);
    } catch (err) {
      break;
    }
  }

  if (exercisesContainer.children.length === 1) {
    exercisesContainer.innerHTML += '<p><em>Пока нет решений. Добавьте файлы 1.js, 2.js... в папку exercises.</em></p>';
  }

  lessonViewEl.appendChild(exercisesContainer);
}

// Экранирование HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Инициализация
window.addEventListener('DOMContentLoaded', () => {
  loadLessons();

  window.addEventListener('hashchange', () => {
    const match = location.hash.match(/lesson-(\d+)/);
    if (match) loadLesson(match[1]);
  });

  // --- Навигация между Уроками и Roadmap ---
const navLessons = document.getElementById('nav-lessons');
const navRoadmap = document.getElementById('nav-roadmap');
const appContainer = document.querySelector('.app-container');
const lessonViewEl = document.getElementById('lesson-view');

// Инициализируем roadmap (но не показываем)
let roadmapInstance = null;

function showLessons() {
  // Показываем боковую панель и уроки
  document.getElementById('sidebar').style.display = 'block';
  appContainer.style.display = 'flex';

  // Восстанавливаем стандартный вид
  lessonViewEl.innerHTML = `
    <h1>Выберите урок</h1>
    <p>Нажмите на урок в левой панели, чтобы начать.</p>
  `;
}

function showRoadmap() {
  document.getElementById('sidebar').style.display = 'none';
  appContainer.style.display = 'block';

  if (!roadmapInstance) {
    roadmapInstance = new RoadmapModule();
    roadmapInstance.init();
  } else {
    roadmapInstance.updateProgress(); // обновляем прогресс
  }
}

// Обработчики кликов
navLessons?.addEventListener('click', e => {
  e.preventDefault();
  history.pushState(null, null, '#');
  showLessons();
});

navRoadmap?.addEventListener('click', e => {
  e.preventDefault();
  history.pushState(null, null, '#roadmap');
  showRoadmap();
});

// Поддержка кнопки "назад"
window.addEventListener('popstate', () => {
  if (location.hash === '#roadmap') {
    showRoadmap();
  } else {
    showLessons();
  }
});


});