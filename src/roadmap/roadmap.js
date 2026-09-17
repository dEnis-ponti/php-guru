// src/roadmap/roadmap.js
class RoadmapModule {
  constructor() {
    this.topics = [];
    this.lessons = [];
    this.completedTopics = JSON.parse(localStorage.getItem('completedTopics')) || [];
    this.currentView = 'roadmap'; // 'roadmap' or 'sidebar'
  }

  async init() {
    await this.loadTopics();
    this.lessons = await this.loadLessons();
    this.render();
    this.bindEvents();
    this.updateProgress();
  }

  async loadTopics() {
    try {
      const res = await fetch('./roadmap/topics.json');
      const data = await res.json();
      this.topics = data.topics;
    } catch (err) {
      console.error('Ошибка загрузки topics.json', err);
      // Используем fallback данные
      this.topics = [
        {
          id: 'basics',
          title: 'Основы',
          position: { x: 50, y: 50 },
          size: { width: 180, height: 50 },
          color: '#fdff00',
          lessons: []
        }
      ];
    }
  }

  async loadLessons() {
    if (window.lessons) {
      return window.lessons; // ✅ Используем уже загруженные уроки
    }

    try {
      const res = await fetch('./lessons/_index.json');
      const lessons = await res.json();

      // 🔥 Сохраняем глобально — чтобы .js тоже видел
      window.lessons = lessons;
      return lessons;
    } catch (err) {
      console.error('Ошибка загрузки _index.json', err);
      return [];
    }
  }

  render() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="roadmap-container">
        <h2>JavaScript Roadmap <small>(<a href="#" id="back-to-lessons">← к урокам</a>)</small></h2>
        <p><em>Кликните по блоку, чтобы открыть уроки по теме. Пройденные темы — зелёные.</em></p>
        <div id="svg-container"></div>
        <div id="progress-bar">
          <strong>Прогресс:</strong>
          <span id="progress-text">0%</span>
        </div>
      </div>
      
      <!-- Боковая панель для отображения уроков -->
      <div id="sidebar">
        <div id="sidebar-header">
          <h3 id="sidebar-title">Тема</h3>
          <button id="sidebar-close">×</button>
        </div>
        <div id="sidebar-content">
          <ul id="lessons-list"></ul>
        </div>
      </div>
    `;

    this.renderSVG();
  }

  renderSVG() {
    const container = document.getElementById('svg-container');
    
    // Создаем SVG элемент
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '600');
    svg.setAttribute('viewBox', '0 0 800 600');
    svg.style.overflow = 'visible';
    
    // Добавляем темы как блоки
    this.topics.forEach(topic => {
      this.createTopicBlock(svg, topic);
    });
    
    // Очищаем контейнер и добавляем новый SVG
    container.innerHTML = '';
    container.appendChild(svg);
  }

  createTopicBlock(svg, topic) {
    const { x, y } = topic.position;
    const { width, height } = topic.size;
    
    // Создаем группу для темы
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('data-topic-id', topic.id);
    group.setAttribute('data-mapped-topic', topic.title);
    
    // Создаем прямоугольник
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', x);
    rect.setAttribute('y', y);
    rect.setAttribute('width', width);
    rect.setAttribute('height', height);
    rect.setAttribute('fill', this.getTopicColor(topic.title));
    rect.setAttribute('stroke', '#333');
    rect.setAttribute('stroke-width', '2');
    rect.setAttribute('rx', '8');
    rect.setAttribute('ry', '8');
    
    // Добавляем текст
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', x + width / 2);
    text.setAttribute('y', y + height / 2);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'middle');
    text.setAttribute('fill', '#333');
    text.setAttribute('font-size', '14');
    text.setAttribute('font-family', 'Arial, sans-serif');
    text.textContent = topic.title;
    
    // Добавляем элементы в группу
    group.appendChild(rect);
    group.appendChild(text);
    
    // Добавляем группу в SVG
    svg.appendChild(group);
    
    // Делаем блок интерактивным
    this.makeBlockInteractive(group, rect, topic.title);
  }

  makeBlockInteractive(group, rect, topicTitle) {
    // Курсор указатель
    rect.style.cursor = 'pointer';

    // Подсветка при наведении
    group.addEventListener('mouseenter', () => {
      rect.setAttribute('fill', '#a5d6ff');
    });

    group.addEventListener('mouseleave', () => {
      rect.setAttribute('fill', this.getTopicColor(topicTitle));
    });

    // Клик по блоку
    group.addEventListener('click', (e) => {
      e.stopPropagation();
      this.showSidebar(topicTitle);
    });
  }

  getTopicColor(topicTitle) {
    return this.completedTopics.includes(topicTitle) ? '#4CAF50' : '#fdff00';
  }

  showSidebar(topicTitle) {
    const sidebar = document.getElementById('sidebar');
    const sidebarTitle = document.getElementById('sidebar-title');
    const lessonsList = document.getElementById('lessons-list');
    
    // Устанавливаем заголовок
    sidebarTitle.textContent = `Тема: ${topicTitle}`;
    
    // Фильтруем уроки по теме
    const topicLessons = this.lessons.filter(lesson => lesson.topic === topicTitle) || [];
    
    // Очищаем список
    lessonsList.innerHTML = '';
    
    if (topicLessons.length === 0) {
      lessonsList.innerHTML = '<li><em>Нет уроков по этой теме</em></li>';
    } else {
      topicLessons.forEach(lesson => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = '#';
        a.dataset.id = lesson.number;
        a.innerHTML = `<strong>${String(lesson.number).padStart(2, '0')}</strong>. ${lesson.title}`;
        a.addEventListener('click', (e) => {
          e.preventDefault();
          window.location.hash = `lesson-${e.target.closest('a').dataset.id}`;
          window.dispatchEvent(new HashChangeEvent('hashchange'));
          this.hideSidebar();
        });
        li.appendChild(a);
        lessonsList.appendChild(li);
      });
    }
    
    // Показываем боковую панель
    sidebar.classList.add('open');
  }

  hideSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.remove('open');
  }

  updateProgress() {
    const totalTopics = this.topics.length;
    const completedCount = this.completedTopics.length;
    const percent = Math.round((completedCount / totalTopics) * 100);

    const el = document.getElementById('progress-text');
    if (el) el.textContent = `${percent}% (${completedCount}/${totalTopics})`;

    // Перерисовываем SVG для обновления цветов
    this.renderSVG();
  }

  bindEvents() {
    document.getElementById('back-to-lessons').addEventListener('click', e => {
      e.preventDefault();
      window.location.hash = '';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    // Обработчик закрытия боковой панели
    document.getElementById('sidebar-close').addEventListener('click', () => {
      this.hideSidebar();
    });

    // Закрытие боковой панели при клике вне
    document.addEventListener('click', (e) => {
      const sidebar = document.getElementById('sidebar');
      if (!e.target.closest('#sidebar') && !e.target.closest('[data-topic-id]') && sidebar.classList.contains('open')) {
        this.hideSidebar();
      }
    });
  }

  // CRUD операции для топиков
  
  // Создать новый топик
  createTopic(topicData) {
    const defaultTopic = {
      id: Date.now().toString(),
      title: 'Новая тема',
      position: { x: 50, y: 50 },
      size: { width: 180, height: 50 },
      color: '#fdff00',
      lessons: []
    };
    
    const newTopic = { ...defaultTopic, ...topicData };
    this.topics.push(newTopic);
    this.renderSVG();
    return newTopic;
  }
  
  // Обновить топик
  updateTopic(topicId, updates) {
    const topic = this.topics.find(t => t.id === topicId);
    if (topic) {
      Object.assign(topic, updates);
      this.renderSVG();
      return topic;
    }
    return null;
  }
  
  // Удалить топик
  deleteTopic(topicId) {
    this.topics = this.topics.filter(t => t.id !== topicId);
    this.renderSVG();
  }
  
  // Получить топик по ID
  getTopic(topicId) {
    return this.topics.find(t => t.id === topicId);
  }
}

// Экспортируем класс для Webpack
export default RoadmapModule;