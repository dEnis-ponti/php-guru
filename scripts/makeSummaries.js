// scripts/makeSummaries.js
// Генерирует конспекты YouTube-уроков через Yandex GPT и пишет их в notes.md
// каждого урока (src/lessons-yt/NNN/notes.md). Скрапер notes.md не затирает.
//
// Использование:
//   node scripts/makeSummaries.js              — все уроки без конспекта
//   node scripts/makeSummaries.js --only=1,5   — только перечисленные номера
//   node scripts/makeSummaries.js --force      — перезаписать даже готовые

const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.join(__dirname, '..');
const LESSONS_YT_DIR = path.join(ROOT, 'src', 'lessons-yt');
const KEYS_FILE = path.join(ROOT, 'api-keys.local.json');

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const onlyArg = args.find((a) => a.startsWith('--only='));
const ONLY = onlyArg
  ? new Set(onlyArg.slice('--only='.length).split(',').map(Number))
  : null;

const MARK = '<!-- summary:yandex -->';

// ---------- утилиты ----------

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
        timeout: 120000,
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

function htmlToText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Yandex GPT ----------

async function summarize(keys, lesson, transcript) {
  const modelUri = `gpt://${keys.folder_id}/${keys.model || 'yandexgpt-lite/latest'}`;
  const system =
    'Ты — методист, готовящий конспекты видеоуроков по PHP для начинающего программиста. ' +
    'Пиши по-русски. Формат — markdown, строго такой структуры:\n' +
    '## О чём урок\n(2–3 предложения)\n' +
    '## Ключевые тезисы\n(маркированный список из 5–10 пунктов, только важное)\n' +
    '## Термины и функции\n(список «термин — короткое объяснение»)\n' +
    '## Пример кода\n(один компактный пример на PHP в блоке ```php, если в уроке есть код; иначе пропусти секцию)\n' +
    '## Что запомнить\n(1–3 главных вывода)\n' +
    'Без воды, без вступлений, только по содержанию транскрипта. Не переводи названия технологий.';

  const r = await httpsPost(
    'https://llm.api.cloud.yandex.net/v1/chat/completions',
    { 'Content-Type': 'application/json', Authorization: `Bearer ${keys.api_key}` },
    JSON.stringify({
      model: modelUri,
      messages: [
        { role: 'system', content: system },
        {
          role: 'user',
          content:
            `Видеоурок «${lesson.title}» (раздел: ${lesson.section}).\n` +
            `Вот автоматический транскрипт ролика (английский):\n\n${transcript}`,
        },
      ],
      stream: false,
    })
  );

  const data = JSON.parse(r.body);
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error(`Yandex ${r.status}: ${r.body.slice(0, 300)}`);
  }
  return { content, usage: data.usage || null };
}

// ---------- основной цикл ----------

async function main() {
  if (!fs.existsSync(KEYS_FILE)) {
    console.error('❌ Нет api-keys.local.json — сначала настрой ключи на экране «Настройки».');
    process.exit(1);
  }
  const allKeys = JSON.parse(fs.readFileSync(KEYS_FILE, 'utf-8'));
  const keys = allKeys.yandex;
  if (!keys?.api_key || !keys?.folder_id) {
    console.error('❌ В api-keys.local.json нужен блок "yandex" (api_key + folder_id).');
    process.exit(1);
  }

  const dirs = fs.readdirSync(LESSONS_YT_DIR).filter((d) => /^\d+$/.test(d)).sort();
  let done = 0, skipped = 0, failed = 0;
  const usageTotal = { input: 0, output: 0 };

  for (const dir of dirs) {
    const number = Number(dir);
    if (ONLY && !ONLY.has(number)) continue;

    const lessonFile = path.join(LESSONS_YT_DIR, dir, 'lesson.json');
    const notesFile = path.join(LESSONS_YT_DIR, dir, 'notes.md');
    if (!fs.existsSync(lessonFile)) continue;

    const lesson = JSON.parse(fs.readFileSync(lessonFile, 'utf-8'));
    const transcript = htmlToText(lesson.contentHTML).slice(0, 14000);

    if (!transcript || transcript.length < 200) {
      console.log(`⏭  ${dir} ${lesson.code || ''} ${lesson.title} — нет транскрипта`);
      skipped++;
      continue;
    }
    if (!FORCE && fs.existsSync(notesFile) && fs.readFileSync(notesFile, 'utf-8').includes(MARK)) {
      console.log(`⏭  ${dir} ${lesson.code || ''} — конспект уже есть`);
      skipped++;
      continue;
    }

    try {
      const { content, usage } = await summarize(keys, lesson, transcript);
      if (usage) {
        usageTotal.input += Number(usage.inputTokens || usage.promptTokens || 0);
        usageTotal.output += Number(usage.completionTokens || 0);
      }
      const header = `# Конспект: ${lesson.code || ''} ${lesson.title}\n\n`;
      fs.writeFileSync(notesFile, header + content.trim() + `\n\n${MARK}\n`, 'utf-8');
      console.log(`✅ ${dir} ${lesson.code || ''} ${lesson.title}`);
      done++;
      await sleep(800); // бережём лимиты API
    } catch (e) {
      console.error(`⚠️  ${dir} ${lesson.title}: ${e.message}`);
      failed++;
      await sleep(3000);
    }
  }

  console.log(
    `\nГотово: ${done} конспектов, пропущено ${skipped}, ошибок ${failed}.` +
    (usageTotal.input || usageTotal.output
      ? ` Токены: вход ~${usageTotal.input}, выход ~${usageTotal.output}.`
      : '')
  );
}

main().catch((e) => { console.error('❌', e.message); process.exit(1); });
