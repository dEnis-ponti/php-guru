// src/screens/chat.js — диалог с тьютором (GigaChat через /api/chat)
import { api } from '../data/api.js';
import { getLessons, getYtLessons, getLesson, invalidate, progressKey } from '../data/store.js';

const MAX_HISTORY = 10;

export default async function renderChat(root, lessonParam) {
  const lessons = await getLessons();
  const ytLessons = await getYtLessons().catch(() => []);

  const options = (list) => list
    .map((l) => {
      const key = progressKey(l);
      const num = l.code || String(l.number).padStart(2, '0');
      return `<option value="${key}">${num}. ${escapeHtml(l.title)}</option>`;
    })
    .join('');

  root.innerHTML = `
    <main class="chat-screen">
      <div class="chat-header">
        <h2>🤖 Тьютор</h2>
        <select id="chat-lesson">
          <option value="">— общие вопросы по PHP —</option>
          <optgroup label="📘 code.mu">${options(lessons)}</optgroup>
          ${ytLessons.length ? `<optgroup label="▶️ YouTube-курс">${options(ytLessons)}</optgroup>` : ''}
        </select>
      </div>
      <div id="chat-log" class="chat-log"></div>
      <form id="chat-form" class="chat-form">
        <textarea id="chat-input" rows="2" placeholder="Вопрос по теме урока… (Enter — отправить, Shift+Enter — перенос)"></textarea>
        <button type="submit" class="btn btn-primary">Отправить</button>
      </form>
    </main>
  `;

  const select = root.querySelector('#chat-lesson');
  const logEl = root.querySelector('#chat-log');
  const form = root.querySelector('#chat-form');
  const input = root.querySelector('#chat-input');

  let currentLesson = null;
  let history = [];

  const historyKey = () => (currentLesson ? `chat:${progressKey(currentLesson)}` : 'chat:general');

  function loadHistory() {
    try {
      history = JSON.parse(localStorage.getItem(historyKey()) || '[]');
    } catch (_) {
      history = [];
    }
  }

  function saveHistory() {
    localStorage.setItem(historyKey(), JSON.stringify(history.slice(-MAX_HISTORY)));
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Рендер markdown-подобного текста: ```-блоки + переносы
  function renderMessage(text) {
    const parts = String(text).split(/```(?:\w+)?\n?/);
    return parts
      .map((part, i) =>
        i % 2 === 1
          ? `<pre class="code-block"><code>${escapeHtml(part)}</code></pre>`
          : `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`
      )
      .join('');
  }

  function renderLog() {
    logEl.innerHTML = '';
    if (currentLesson) {
      const info = document.createElement('div');
      info.className = 'chat-context';
      info.innerHTML = `
        Контекст: урок ${escapeHtml(currentLesson.code || String(currentLesson.number).padStart(2, '0'))} «${escapeHtml(currentLesson.title)}»
        <a href="#/lessons/${progressKey(currentLesson)}">📖 открыть урок</a>
      `;
      logEl.appendChild(info);
    }
    if (!history.length) {
      const hint = document.createElement('p');
      hint.className = 'chat-hint';
      hint.textContent = currentLesson
        ? 'Спросите что-нибудь по этому уроку — тьютор видит его текст.'
        : 'Выберите урок выше или задайте общий вопрос по PHP.';
      logEl.appendChild(hint);
    }
    for (const msg of history) {
      const div = document.createElement('div');
      div.className = `chat-msg chat-msg-${msg.role}`;
      div.innerHTML = renderMessage(msg.content);

      if (msg.role === 'assistant') {
        const actions = document.createElement('div');
        actions.className = 'chat-msg-actions';
        const saveBtn = document.createElement('button');
        saveBtn.className = 'btn btn-small';
        saveBtn.textContent = '➕ Сделать уроком';
        saveBtn.addEventListener('click', () => saveAsLesson(msg.content));
        actions.appendChild(saveBtn);
        div.appendChild(actions);
      }
      logEl.appendChild(div);
    }
    logEl.scrollTop = logEl.scrollHeight;
  }

  async function saveAsLesson(content) {
    const title = prompt('Название нового урока:', 'Заметка от тьютора');
    if (!title) return;
    const topic =
      prompt('Тема (как в списке уроков, новая тема создастся автоматически):',
        currentLesson?.topic || 'Мои заметки') || 'Мои заметки';
    try {
      const result = await api.createLesson({
        title,
        topic,
        contentHTML: `<div class="tutor-note">${renderMessage(content)}</div>`,
        notes: '',
      });

      // Добавляем узел в roadmap, если такой темы там ещё нет
      try {
        const roadmap = await api.getRoadmap();
        if (!roadmap.nodes.some((n) => n.topic === topic)) {
          const maxY = Math.max(0, ...roadmap.nodes.map((n) => n.y));
          roadmap.nodes.push({
            id: `topic-${Date.now()}`,
            title: topic,
            topic,
            x: 60,
            y: maxY + 90,
            custom: true,
          });
          await api.saveRoadmap(roadmap);
        }
      } catch (_) {
        // roadmap не обновился — не критично
      }

      invalidate();
      alert(`Урок №${result.number} создан. Он появится на экране уроков и в roadmap.`);
    } catch (err) {
      alert(`Не удалось создать урок: ${err.message}`);
    }
  }

  async function send(text) {
    history.push({ role: 'user', content: text });
    saveHistory();
    renderLog();

    const pending = document.createElement('div');
    pending.className = 'chat-msg chat-msg-assistant chat-pending';
    pending.textContent = 'Тьютор думает…';
    logEl.appendChild(pending);
    logEl.scrollTop = logEl.scrollHeight;

    try {
      const res = await api.chat({
        lessonNumber: currentLesson ? progressKey(currentLesson) : null,
        messages: history.slice(-MAX_HISTORY),
      });
      history.push({ role: 'assistant', content: res.content });
    } catch (err) {
      history.push({
        role: 'assistant',
        content: `⚠️ Ошибка: ${err.message}\n\nПроверьте ключи на экране «Настройки».`,
      });
    }
    saveHistory();
    renderLog();
  }

  select.addEventListener('change', async () => {
    currentLesson = select.value ? await getLesson(select.value) : null;
    loadHistory();
    renderLog();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    send(text);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  // Открытие по ссылке #/chat/42 или #/chat/yt:5
  if (lessonParam) {
    const found = await getLesson(lessonParam).catch(() => null);
    if (found) {
      select.value = lessonParam;
      currentLesson = found;
    }
  }

  loadHistory();
  renderLog();
}
