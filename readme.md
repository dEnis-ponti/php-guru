# PHP Guru — рабочая тетрадь по PHP с ИИ-тьютором

🎓 **Интерактивная учебная платформа по PHP для самостоятельного обучения**

Приложение на базе уроков с сайта [code.mu](https://code.mu/ru/php/book/prime/): читай уроки, отмечай прогресс, смотри roadmap технологии и закрепляй материал в диалоге с ИИ-тьютором (Yandex AI Studio / GigaChat).

---

## 🚀 Экраны

- 🗺️ **Roadmap** — карта тем курса в стиле roadmap.sh. Автогенерируется из спарсенных уроков; узлы можно перетаскивать, связывать, добавлять свои; виден прогресс по каждой теме. Сохраняется в `src/roadmap/roadmap.json`.
- 📚 **Уроки** — 447 уроков с code.mu, группировка по темам (порядок тем берётся из roadmap), отметки «пройдено», решения упражнений (`exercises/*.php`) и заметки (`notes.md`).
- 🤖 **Тьютор** — чат с ИИ в контексте выбранного урока: текст урока подмешивается в системный промпт. История по каждому уроку. Ответ тьютора можно одной кнопкой сохранить как новый урок (он появится в списке и на roadmap).
- ⚙️ **Настройки** — ключи нейросети, бэкапы уроков, переиндексация, сброс прогресса.

---

## 🔧 Быстрый старт

```bash
npm install
npm run dev
```

Откроется браузер на `http://localhost:8080`. Перед запуском автоматически пересобирается индекс уроков (`scripts/generate-index.js`).

Сборка статики в `dist/`:

```bash
npm run build
```

> ⚠️ Экраны «Тьютор» и «Настройки» работают только через `npm run dev`: мини-API (`scripts/dev-api.js`) подключается к webpack dev-server и даёт фронту запись файлов и прокси к ИИ. В собранной статике доступны «Уроки» и «Roadmap» (без сохранения).

---

## 🤖 Подключение ИИ-тьютора

Нужны ключи одного из провайдеров. Вводятся на экране «Настройки» или вручную в `api-keys.local.json` (файл в `.gitignore`, пример — `api-keys.local.json.example`).

### Yandex AI Studio (рекомендуется)

1. `console.yandex.cloud` → создай **платёжный аккаунт** (без него API не работает даже на стартовом гранте).
2. IAM → создай **сервисный аккаунт**, назначь роль `ai.languageModels.user` на облако или каталог.
3. В карточке сервисного аккаунта: «Создать API-ключ» → область `yc.ai.languageModels.execute` → сохрани secret (показывается один раз).
4. Folder ID — из URL консоли (`.../folders/b1g...`).
5. Модель по умолчанию `yandexgpt-lite/latest` (~0,2 ₽ / 1000 токенов, диалог по уроку стоит доли копейки).

### GigaChat (альтернатива)

1. `developers.sber.ru` → Studio → проект **GigaChat API** → «Настройки API» → «Получить ключ».
2. Вставь Authorization Key (или пару Client ID + Secret), scope `GIGACHAT_API_PERS`.
3. Для физлиц действует бесплатный freemium-режим.

Провайдер переключается в настройках; оба конфига могут лежать в файле одновременно.

---

## 📂 Структура

```
src/
  index.html          — шелл приложения (навигация 4 экранов)
  main.js             — hash-роутер (#/roadmap, #/lessons, #/chat, #/settings)
  screens/            — экраны: roadmap.js, lessons.js, chat.js, settings.js
  data/               — api.js (клиент мини-API), store.js (кэш, прогресс)
  lessons/NN/         — уроки: lesson.json, notes.md, exercises/*.php
  roadmap/roadmap.json— карта тем (создаётся автоматически, редактируется в UI)
scripts/
  dev-api.js          — мини-API dev-server: /api/roadmap, /api/chat, /api/lessons, /api/backup, /api/keys
  generate-index.js   — индекс уроков → dist/lessons/_index.json
  makeExercises.js    — заготовки файлов упражнений
scraper/              — парсинг уроков с code.mu (axios + cheerio)
backups/              — бэкапы src/lessons (в .gitignore)
api-keys.local.json   — ключи ИИ (в .gitignore)
```

Пайплайн контента: парсер (`scraper/`) → `src/lessons/NN/lesson.json` → `generate-index.js` → `dist/lessons/_index.json` → экраны.

---

## 🛠 Технологии

- Чистый JS (без фреймворков), webpack 5, webpack-dev-server
- Мини-API на стандартных модулях Node (`http`/`https`/`fs`) — без новых зависимостей
- `axios` + `cheerio` — парсер уроков
- ИИ: Yandex AI Studio (OpenAI-совместимый API) / GigaChat API — через прокси в dev-server, секреты не попадают в браузерный бандл

---

## 📦 Прочее

- Прогресс (пройденные уроки, история чатов) хранится в `localStorage` браузера.
- Решения упражнений запускаются через локальный виртуальный хост `http://php-guru` (WAMP/OpenServer, корень — папка проекта).
- CLI-тьютор из проекта [php-tutor-agent](https://github.com/dEnis-ponti/php-tutor-agent): `npm run tutor` (устаревший путь; встроенный экран «Тьютор» удобнее).
- Репозиторий: [github.com/dEnis-ponti/php-guru](https://github.com/dEnis-ponti/php-guru)
