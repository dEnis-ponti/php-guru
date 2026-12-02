// src/screens/settings.js — ключи GigaChat, бэкапы, переиндексация
import { api } from '../data/api.js';
import { invalidate } from '../data/store.js';

export default async function renderSettings(root) {
  root.innerHTML = `
    <main class="settings-screen">
      <h2>⚙️ Настройки</h2>

      <section class="settings-card">
        <h3>Статус</h3>
        <div id="settings-status">Загружаю…</div>
      </section>

      <section class="settings-card">
        <h3>Ключи GigaChat</h3>
        <p class="settings-hint">
          Получить: <a href="https://developers.sber.ru/studio/workspaces" target="_blank">GigaChat Studio</a>
          → проект → «Ключи авторизации». Хранятся локально в <code>api-keys.local.json</code> (вне git).
        </p>
        <form id="keys-form" class="settings-form">
          <label>Client ID
            <input type="text" id="key-client-id" autocomplete="off" />
          </label>
          <label>Client Secret
            <input type="password" id="key-client-secret" autocomplete="off" />
          </label>
          <label>Authorization Key <small>(проще всего: одна строка из кнопки «Получить ключ» — тогда Client ID/Secret можно оставить пустыми)</small>
            <input type="password" id="key-auth-key" autocomplete="off" />
          </label>
          <label>Scope
            <select id="key-scope">
              <option value="GIGACHAT_API_PERS">GIGACHAT_API_PERS (физлицо)</option>
              <option value="GIGACHAT_API_B2B">GIGACHAT_API_B2B</option>
              <option value="GIGACHAT_API_CORP">GIGACHAT_API_CORP</option>
            </select>
          </label>
          <label>Модель
            <select id="key-model">
              <option value="GigaChat">GigaChat</option>
              <option value="GigaChat-Pro">GigaChat-Pro</option>
              <option value="GigaChat-Max">GigaChat-Max</option>
            </select>
          </label>
          <button type="submit" class="btn btn-primary">Сохранить ключи</button>
          <span id="keys-status"></span>
        </form>
      </section>

      <section class="settings-card">
        <h3>Бэкапы уроков</h3>
        <p class="settings-hint">Копия папки <code>src/lessons</code> — на случай экспериментов с парсером.</p>
        <button id="btn-backup" class="btn">📦 Сделать бэкап</button>
        <span id="backup-status"></span>
        <ul id="backups-list" class="backups-list"></ul>
      </section>

      <section class="settings-card">
        <h3>Обслуживание</h3>
        <button id="btn-reindex" class="btn">🔄 Переиндексировать уроки</button>
        <span id="reindex-status"></span>
        <hr />
        <button id="btn-reset-progress" class="btn btn-danger">🗑 Сбросить прогресс (пройденные уроки)</button>
      </section>
    </main>
  `;

  const $ = (sel) => root.querySelector(sel);

  // --- Статус ---
  try {
    const st = await api.status();
    $('#settings-status').innerHTML = `
      <ul class="status-list">
        <li>Уроков спарсено: <strong>${st.lessons ?? '—'}</strong> (тем: ${st.topics ?? '—'})</li>
        <li>Индекс обновлён: <strong>${st.indexDate ? new Date(st.indexDate).toLocaleString() : '—'}</strong></li>
        <li>Roadmap: <strong>${st.roadmapExists ? 'есть' : 'будет автогенерирован'}</strong></li>
        <li>Ключи GigaChat: <strong>${st.keysConfigured ? '✔ настроены' : '✘ не заданы'}</strong></li>
      </ul>
    `;
  } catch (err) {
    $('#settings-status').textContent = `Мини-API недоступен: ${err.message}. Запустите проект через npm start.`;
  }

  // --- Ключи (API отдаёт только флаг настройки, сами секреты не читаем) ---
  try {
    const keys = await api.getKeys();
    if (keys.configured) {
      $('#keys-status').textContent = 'Ключи уже сохранены — введите новые, чтобы заменить.';
    }
  } catch (_) { /* API недоступен */ }

  $('#keys-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#keys-status').textContent = 'Сохраняю…';
    try {
      await api.saveKeys({
        client_id: $('#key-client-id').value.trim(),
        client_secret: $('#key-client-secret').value.trim(),
        auth_key: $('#key-auth-key').value.trim(),
        scope: $('#key-scope').value,
        model: $('#key-model').value,
      });
      $('#keys-status').textContent = '✔ Сохранено';
    } catch (err) {
      $('#keys-status').textContent = `Ошибка: ${err.message}`;
    }
  });

  // --- Бэкапы ---
  async function renderBackups() {
    try {
      const { backups: list } = await api.backups();
      $('#backups-list').innerHTML = list.length
        ? list
            .map(
              (b) =>
                `<li><code>${b.name}</code> — ${b.lessonsCount ?? '?'} уроков, ${(b.size / 1024 / 1024).toFixed(1)} МБ, ${new Date(b.created).toLocaleString()}</li>`
            )
            .join('')
        : '<li><em>Бэкапов пока нет</em></li>';
    } catch (_) {
      $('#backups-list').innerHTML = '';
    }
  }

  $('#btn-backup').addEventListener('click', async () => {
    $('#backup-status').textContent = 'Копирую…';
    try {
      const res = await api.backup();
      $('#backup-status').textContent = `✔ ${res.name}`;
      renderBackups();
    } catch (err) {
      $('#backup-status').textContent = `Ошибка: ${err.message}`;
    }
  });

  // --- Переиндексация ---
  $('#btn-reindex').addEventListener('click', async () => {
    $('#reindex-status').textContent = 'Индексирую…';
    try {
      const res = await api.reindex();
      invalidate();
      $('#reindex-status').textContent = `✔ ${res.lessonsCount} уроков`;
    } catch (err) {
      $('#reindex-status').textContent = `Ошибка: ${err.message}`;
    }
  });

  // --- Сброс прогресса ---
  $('#btn-reset-progress').addEventListener('click', () => {
    if (!confirm('Сбросить отметки о прохождении всех уроков?')) return;
    localStorage.removeItem('completedLessons');
    localStorage.removeItem('lastLessonId');
    alert('Прогресс сброшен.');
  });

  renderBackups();
}
