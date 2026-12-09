// scripts/dev-api.js
// Мини-API внутри webpack dev-server (без новых зависимостей).
// Даёт фронту то, чего браузер не умеет: запись файлов (roadmap.json,
// свои уроки, бэкапы) и прокси к GigaChat (секреты не попадают в бандл).
//
// Подключение: webpack.config.js → devServer.setupMiddlewares.

const fs = require('fs');
const path = require('path');
const https = require('https');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const LESSONS_DIR = path.join(ROOT, 'src', 'lessons');
const LESSONS_YT_DIR = path.join(ROOT, 'src', 'lessons-yt');
const ROADMAP_FILE = path.join(ROOT, 'src', 'roadmap', 'roadmap.json');
const KEYS_FILE = path.join(ROOT, 'api-keys.local.json');
const BACKUPS_DIR = path.join(ROOT, 'backups');

// ---------- утилиты ----------

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 5e6) req.destroy(); });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch (e) { reject(new Error('Невалидный JSON в теле запроса')); }
    });
    req.on('error', reject);
  });
}

// HTTPS POST без проверки сертификата: серверы Сбера подписаны корневым
// сертификатом Минцифры, которого нет в стандартном хранилище Node.
function httpsPost(url, headers, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method: 'POST',
        headers,
        rejectUnauthorized: false,
        timeout: 60000,
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode, body: data }));
      }
    );
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.write(body);
    req.end();
  });
}

function uuid() {
  const d = require('crypto').randomBytes(16);
  d[6] = (d[6] & 0x0f) | 0x40;
  d[8] = (d[8] & 0x3f) | 0x80;
  return d.toString('hex').replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
}

// ---------- GigaChat ----------

let gcToken = null; // { token, expires }

function readAllKeys() {
  if (!fs.existsSync(KEYS_FILE)) return null;
  try { return JSON.parse(fs.readFileSync(KEYS_FILE, 'utf-8')); }
  catch { return null; }
}

function readKeys() {
  return readAllKeys()?.gigachat || null;
}

// Активный провайдер: явный выбор в файле ключей, иначе — кто настроен
function activeProvider(all) {
  if (!all) return null;
  if (all.provider) return all.provider;
  if (all.yandex?.api_key) return 'yandex';
  const g = all.gigachat;
  if (g && (g.auth_key || (g.client_id && g.client_secret))) return 'gigachat';
  return null;
}

async function gigachatToken(keys) {
  if (gcToken && gcToken.expires > Date.now() + 60000) return gcToken.token;

  // Готовый Authorization Key из личного кабинета или base64(client_id:client_secret)
  const auth = keys.auth_key
    ? String(keys.auth_key).trim()
    : Buffer.from(`${keys.client_id}:${keys.client_secret}`).toString('base64');
  const r = await httpsPost(
    'https://ngw.devices.sberbank.ru:9443/api/v2/oauth',
    {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      RqUID: uuid(),
      Authorization: `Basic ${auth}`,
    },
    `scope=${encodeURIComponent(keys.scope || 'GIGACHAT_API_PERS')}`
  );
  const data = JSON.parse(r.body);
  if (!data.access_token) {
    throw new Error(`GigaChat OAuth ${r.status}: ${r.body.slice(0, 300)}`);
  }
  gcToken = { token: data.access_token, expires: data.expires_at || Date.now() + 1740000 };
  return gcToken.token;
}

// Текст урока для системного промпта (HTML → plain text)
// ref: "101" (code.mu, src/lessons) или "yt:5" (YouTube-курс, src/lessons-yt)
function lessonContext(ref) {
  if (!ref) return null;
  const isYt = String(ref).startsWith('yt:');
  const n = isYt ? String(ref).slice(3) : String(ref);
  const dir = path.join(isYt ? LESSONS_YT_DIR : LESSONS_DIR, isYt ? n.padStart(3, '0') : n);
  const file = path.join(dir, 'lesson.json');
  if (!fs.existsSync(file)) return null;
  try {
    const l = JSON.parse(fs.readFileSync(file, 'utf-8'));
    const text = String(l.contentHTML || '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>').replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 8000);
    return {
      number: l.code || l.number,
      title: l.title,
      topic: l.topic,
      videoUrl: l.source === 'youtube' ? l.url : null,
      text,
    };
  } catch { return null; }
}

async function handleChat(req, res) {
  const all = readAllKeys();
  const provider = activeProvider(all);
  if (!provider) {
    return sendJson(res, 400, {
      error: 'Не заданы ключи. Заполни api-keys.local.json (см. api-keys.local.json.example) или экран Настройки (Яндекс или GigaChat).',
    });
  }
  const { messages, lessonNumber, model } = await readBody(req);
  if (!Array.isArray(messages)) return sendJson(res, 400, { error: 'messages должен быть массивом' });

  // Системный промпт: роль тьютора + текст выбранного урока
  const lesson = lessonContext(lessonNumber);
  const system = lesson
    ? `Ты — наставник по PHP для начинающего. Ученик проходит урок «${lesson.title}» (${lesson.topic}). ` +
      (lesson.videoUrl
        ? `Это видеоурок с YouTube (${lesson.videoUrl}) — ученик смотрит ролик, а ты помогаешь разобраться. ` : '') +
      `Отвечай по-русски, кратко и по делу, приводи примеры кода на PHP. ` +
      (lesson.text
        ? `Опирайся на материал урока ниже; если вопрос выходит за его рамки — ответь и мягко свяжи с темой урока.\n\nМатериал урока:\n${lesson.text}`
        : `Текст урока недоступен — опирайся на название и тему, отвечай по существу вопроса.`)
    : 'Ты — наставник по PHP для начинающего. Отвечай по-русски, кратко и по делу, приводи примеры кода на PHP.';

  const fullMessages = [{ role: 'system', content: system }, ...messages];

  try {
    if (provider === 'yandex') {
      return await chatYandex(all.yandex, fullMessages, model, res);
    }
    return await chatGigachat(all.gigachat, fullMessages, model, res);
  } catch (e) {
    sendJson(res, 502, { error: e.message });
  }
}

// Yandex AI Studio: OpenAI-совместимый endpoint, Bearer API-ключ,
// модель — URI вида gpt://<folder_id>/<модель>/latest
async function chatYandex(keys, messages, model, res) {
  if (!keys?.api_key || !keys?.folder_id) {
    return sendJson(res, 400, { error: 'Для Яндекса нужны api_key и folder_id (экран Настройки).' });
  }
  const modelUri = `gpt://${keys.folder_id}/${model || keys.model || 'yandexgpt-lite/latest'}`;
  const r = await httpsPost(
    'https://llm.api.cloud.yandex.net/v1/chat/completions',
    { 'Content-Type': 'application/json', Authorization: `Bearer ${keys.api_key}` },
    JSON.stringify({ model: modelUri, messages, stream: false })
  );
  const data = JSON.parse(r.body);
  const content = data.choices?.[0]?.message?.content;
  if (content == null) {
    return sendJson(res, 502, { error: `Yandex ${r.status}: ${r.body.slice(0, 300)}` });
  }
  sendJson(res, 200, { content, usage: data.usage || null, provider: 'yandex' });
}

async function chatGigachat(keys, messages, model, res) {
  if (!keys || (!keys.auth_key && (!keys.client_id || !keys.client_secret))) {
    return sendJson(res, 400, { error: 'Не заданы ключи GigaChat (экран Настройки).' });
  }
  const token = await gigachatToken(keys);
  const r = await httpsPost(
    // Целевой URL для новых подключений (с 17.07.2026): api.giga.chat
    'https://api.giga.chat/v1/chat/completions',
    { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    JSON.stringify({ model: model || keys.model || 'GigaChat', messages, stream: false })
  );
  const data = JSON.parse(r.body);
  const content = data.choices?.[0]?.message?.content;
  if (content == null) {
    return sendJson(res, 502, { error: `GigaChat ${r.status}: ${r.body.slice(0, 300)}` });
  }
  sendJson(res, 200, { content, usage: data.usage || null, provider: 'gigachat' });
}

// ---------- roadmap ----------

// Автогенерация узлов из тем уроков (grid), если roadmap.json ещё нет
function autoRoadmap() {
  const topics = new Map(); // topic -> min lesson number
  for (const dir of fs.readdirSync(LESSONS_DIR)) {
    const file = path.join(LESSONS_DIR, dir, 'lesson.json');
    if (!/^\d+$/.test(dir) || !fs.existsSync(file)) continue;
    try {
      const l = JSON.parse(fs.readFileSync(file, 'utf-8'));
      const topic = l.topic || 'Без темы';
      const n = Number(l.number ?? dir);
      if (!topics.has(topic) || n < topics.get(topic)) topics.set(topic, n);
    } catch { /* пропускаем битые */ }
  }
  const sorted = [...topics.entries()].sort((a, b) => a[1] - b[1]);
  // вертикальная «спина» по центру, как на roadmap.sh
  const NODE_W = 220, STEP = 100, X = (1600 - NODE_W) / 2, Y0 = 50;
  const nodes = sorted.map(([topic], i) => ({
    id: 'topic-' + topic.toLowerCase().replace(/[^a-zа-яё0-9]+/giu, '-'),
    title: topic,
    topic,
    x: X,
    y: Y0 + i * STEP,
    custom: false,
  }));
  // связи «по порядку изучения»
  const edges = nodes.slice(1).map((n, i) => ({ a: nodes[i].id, b: n.id }));
  return { version: 1, nodes, edges };
}

function handleGetRoadmap(req, res) {
  if (fs.existsSync(ROADMAP_FILE)) {
    try {
      return sendJson(res, 200, JSON.parse(fs.readFileSync(ROADMAP_FILE, 'utf-8')));
    } catch { /* упадём в автогенерацию */ }
  }
  sendJson(res, 200, autoRoadmap());
}

async function handlePutRoadmap(req, res) {
  const data = await readBody(req);
  if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) {
    return sendJson(res, 400, { error: 'Ожидается {version, nodes[], edges[]}' });
  }
  data.version = 1;
  fs.mkdirSync(path.dirname(ROADMAP_FILE), { recursive: true });
  fs.writeFileSync(ROADMAP_FILE, JSON.stringify(data, null, 2), 'utf-8');
  sendJson(res, 200, { ok: true, nodes: data.nodes.length, edges: data.edges.length });
}

// ---------- уроки ----------

function reindex() {
  execSync('node scripts/generate-index.js', { cwd: ROOT, stdio: 'pipe' });
}

async function handleCreateLesson(req, res) {
  const { title, topic, contentHTML, notes } = await readBody(req);
  if (!title || !String(title).trim()) return sendJson(res, 400, { error: 'Нужен title' });

  // следующий свободный номер
  let max = 0;
  for (const dir of fs.readdirSync(LESSONS_DIR)) {
    if (/^\d+$/.test(dir)) max = Math.max(max, Number(dir));
  }
  const number = max + 1;

  const dir = path.join(LESSONS_DIR, String(number));
  fs.mkdirSync(dir, { recursive: true });
  const lesson = {
    number,
    title: String(title).trim(),
    topic: String(topic || 'Мои уроки').trim(),
    inTopicNumber: 1,
    url: null,
    contentHTML: contentHTML || '',
    custom: true,
  };
  fs.writeFileSync(path.join(dir, 'lesson.json'), JSON.stringify(lesson, null, 2), 'utf-8');
  fs.writeFileSync(path.join(dir, 'notes.md'), `# ${lesson.title}\n\n${notes || '<!-- Ваши заметки -->\n'}`, 'utf-8');

  try { reindex(); } catch (e) { /* индекс пересоберётся при следующем dev-запуске */ }

  sendJson(res, 200, { ok: true, number, topic: lesson.topic });
}

// ---------- бэкапы / статус ----------

function handleBackup(req, res) {
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const name = `lessons-${stamp}`;
  const dest = path.join(BACKUPS_DIR, name);
  fs.cpSync(LESSONS_DIR, dest, { recursive: true });
  sendJson(res, 200, { ok: true, name });
}

function dirSize(dir) {
  let size = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) size += dirSize(p);
    else size += fs.statSync(p).size;
  }
  return size;
}

function handleBackups(req, res) {
  const list = fs.existsSync(BACKUPS_DIR)
    ? fs.readdirSync(BACKUPS_DIR)
        .filter((d) => fs.statSync(path.join(BACKUPS_DIR, d)).isDirectory())
        .sort()
        .reverse()
        .map((name) => {
          const dir = path.join(BACKUPS_DIR, name);
          const lessonsCount = fs.readdirSync(dir).filter((d) => /^\d+$/.test(d)).length;
          return {
            name,
            lessonsCount,
            size: dirSize(dir),
            created: fs.statSync(dir).mtime.toISOString(),
          };
        })
    : [];
  sendJson(res, 200, { backups: list });
}

function handleStatus(req, res) {
  let lessons = 0, topics = new Set();
  for (const dir of fs.readdirSync(LESSONS_DIR)) {
    const file = path.join(LESSONS_DIR, dir, 'lesson.json');
    if (/^\d+$/.test(dir) && fs.existsSync(file)) {
      lessons++;
      try { topics.add(JSON.parse(fs.readFileSync(file, 'utf-8')).topic || 'Без темы'); } catch {}
    }
  }
  const indexFile = path.join(ROOT, 'dist', 'lessons', '_index.json');
  sendJson(res, 200, {
    lessons,
    topics: topics.size,
    indexDate: fs.existsSync(indexFile) ? fs.statSync(indexFile).mtime.toISOString() : null,
    keysConfigured: Boolean(activeProvider(readAllKeys())),
    provider: activeProvider(readAllKeys()),
    roadmapExists: fs.existsSync(ROADMAP_FILE),
  });
}

async function handleSaveKeys(req, res) {
  const body = await readBody(req);
  const provider = body.provider === 'gigachat' ? 'gigachat' : 'yandex';

  const current = readAllKeys() || {};
  const out = { ...current, provider };

  if (provider === 'yandex') {
    const { api_key, folder_id, model } = body;
    if (!api_key || !folder_id) {
      return sendJson(res, 400, { error: 'Для Яндекса нужны API-ключ и Folder ID' });
    }
    out.yandex = {
      api_key: String(api_key).trim(),
      folder_id: String(folder_id).trim(),
      model: model || 'yandexgpt-lite/latest',
    };
  } else {
    const { client_id, client_secret, auth_key, scope, model } = body;
    const hasPair = client_id && client_secret;
    if (!hasPair && !auth_key) {
      return sendJson(res, 400, { error: 'Нужны client_id + client_secret ИЛИ готовый Authorization Key' });
    }
    out.gigachat = {
      client_id: String(client_id || '').trim(),
      client_secret: String(client_secret || '').trim(),
      auth_key: String(auth_key || '').trim(),
      scope: scope || 'GIGACHAT_API_PERS',
      model: model || 'GigaChat',
    };
  }

  fs.writeFileSync(KEYS_FILE, JSON.stringify(out, null, 2), 'utf-8');
  gcToken = null; // сброс кэша токена
  sendJson(res, 200, { ok: true, provider });
}

// ---------- роутер ----------

const routes = {
  'GET /api/status': handleStatus,
  'GET /api/roadmap': handleGetRoadmap,
  'PUT /api/roadmap': handlePutRoadmap,
  'POST /api/lessons': handleCreateLesson,
  'POST /api/chat': handleChat,
  'GET /api/keys': (req, res) => {
    const all = readAllKeys();
    return sendJson(res, 200, {
      configured: Boolean(activeProvider(all)),
      provider: activeProvider(all),
    });
  },
  'POST /api/keys': handleSaveKeys,
  'POST /api/backup': handleBackup,
  'GET /api/backups': handleBackups,
  'POST /api/reindex': (req, res) => {
    try {
      reindex();
      const indexFile = path.join(ROOT, 'dist', 'lessons', '_index.json');
      const lessonsCount = fs.existsSync(indexFile)
        ? JSON.parse(fs.readFileSync(indexFile, 'utf-8')).length
        : 0;
      sendJson(res, 200, { ok: true, lessonsCount });
    } catch (e) { sendJson(res, 500, { error: e.message }); }
  },
};

function attach(devServer) {
  devServer.app.use('/api', (req, res) => {
    const handler = routes[`${req.method} /api${req.path}`];
    if (!handler) return sendJson(res, 404, { error: `Нет маршрута ${req.method} /api${req.path}` });
    Promise.resolve(handler(req, res)).catch((e) => sendJson(res, 500, { error: e.message }));
  });
  console.log('[dev-api] /api/* endpoints подключены');
}

module.exports = { attach };
