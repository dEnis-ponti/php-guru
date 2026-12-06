// scraper/fetch-youtube-course.js
// Собирает YouTube-курс «Learn PHP The Right Way» в уроки php-guru.
//
// Источники:
//   1. Официальный outline Gio (GitHub) — секции, номера, порядок уроков.
//   2. scraper/yt-playlist.json — метаданные плейлиста (yt-dlp --flat-playlist).
//   3. scraper/youtube-subs/<videoId>.vtt — субтитры, если выгружены (необязательно).
//
// Результат:
//   src/lessons-yt/NN/lesson.json   — по одному на ролик
//   dist/lessons-yt/_index.json     — индекс для фронта
//
// Запуск: node scraper/fetch-youtube-course.js
// Обновить метаданные плейлиста:
//   python -m yt_dlp --flat-playlist --dump-single-json "<url плейлиста>" > scraper/yt-playlist.json

const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.join(__dirname, '..');
const OUTLINE_URL = 'https://raw.githubusercontent.com/ggelashvili/learnphptherightway-outline/main/README.md';
const PLAYLIST_META = path.join(__dirname, 'yt-playlist.json');
const SUBS_DIR = path.join(__dirname, 'youtube-subs');
const OUT_DIR = path.join(ROOT, 'src', 'lessons-yt');
const INDEX_OUT = path.join(ROOT, 'dist', 'lessons-yt', '_index.json');

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(fetchText(res.headers.location));
      }
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

// Разбор outline: секции «# Section N - Name» и строки «- [Lesson X.Y - Title](url)»
function parseOutline(md) {
  const lessons = [];
  let section = 'Без секции';
  for (const line of md.split('\n')) {
    const sec = line.match(/^#\s+Section\s+\d+\s*-\s*(.+)$/i);
    if (sec) { section = sec[1].trim(); continue; }
    const l = line.match(/^\s*-\s*\[Lesson\s+([\w.]+)\s*-\s*(.+?)\]\((https?:\/\/(?:youtu\.be\/|(?:www\.)?youtube\.com\/watch\?v=)([\w-]+))/i);
    if (l) {
      lessons.push({ code: l[1], title: l[2].trim(), url: l[3], videoId: l[4], section });
    }
  }
  return lessons;
}

// VTT → [{start: секунды, text}]
function parseVtt(vtt) {
  const cues = [];
  const isAutoCaptions = /^Kind:\s*captions/m.test(vtt);
  const blocks = vtt.split(/\r?\n\r?\n/);
  for (const block of blocks) {
    const lines = block.trim().split(/\r?\n/);
    const timeLine = lines.find((l) => l.includes('-->'));
    if (!timeLine) continue;
    const startRaw = timeLine.split('-->')[0].trim().split(' ')[0];
    const m = startRaw.match(/(?:(\d+):)?(\d+):(\d+)[.,](\d+)/);
    if (!m) continue;
    const start = (Number(m[1] || 0) * 3600) + Number(m[2]) * 60 + Number(m[3]);
    let textLines = lines.slice(lines.indexOf(timeLine) + 1);
    // Автосубтитры YouTube («Kind: captions») в каждом блоке повторяют
    // предыдущую фразу: новый текст — только последняя строка блока.
    if (isAutoCaptions && textLines.length > 1) {
      textLines = textLines.slice(-1);
    }
    let text = textLines.join(' ')
      .replace(/<[^>]+>/g, '')   // теги вида <c>, <00:00:01.000>
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    // склейка повторов автосубтитров (YouTube дублирует строки)
    if (cues.length && cues[cues.length - 1].text === text) continue;
    cues.push({ start, text });
  }
  return cues;
}

function fmtTime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return (h ? String(h).padStart(2, '0') + ':' : '') +
    String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

// Транскрипт → читабельный HTML: абзацы по ~60 сек с кликабельным таймкодом
function transcriptToHtml(cues, videoId) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const paragraphs = [];
  let current = null;
  let lastMark = -999;
  for (const c of cues) {
    if (!current || c.start - lastMark >= 60) {
      if (current) paragraphs.push(current);
      current = {
        time: fmtTime(c.start),
        url: `https://youtu.be/${videoId}?t=${c.start}`,
        text: [],
      };
      lastMark = c.start;
    }
    current.text.push(c.text);
  }
  if (current) paragraphs.push(current);

  const body = paragraphs.map((p) => {
    let text = esc(p.text.join(' '));
    // автосубтитры без капитализации — поднимаем первую букву абзаца
    text = text.replace(/^([a-zа-я])/, (ch) => ch.toUpperCase());
    return `<p><a class="yt-timecode" href="${p.url}" target="_blank">${p.time}</a>${text}</p>`;
  });
  return `<div class="yt-transcript">${body.join('')}</div>`;
}

async function main() {
  console.log('📥 Читаю outline курса с GitHub…');
  const outline = parseOutline(await fetchText(OUTLINE_URL));
  console.log(`   уроков в outline: ${outline.length}`);

  let meta = [];
  if (fs.existsSync(PLAYLIST_META)) {
    const pl = JSON.parse(fs.readFileSync(PLAYLIST_META, 'utf-8'));
    meta = pl.entries || [];
    console.log(`   видео в плейлисте: ${meta.length}`);
  } else {
    console.warn('⚠️  Нет scraper/yt-playlist.json — описания и длительности будут пустыми');
  }
  const metaById = new Map(meta.map((e) => [e.id, e]));

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const index = [];
  let withSubs = 0;

  outline.forEach((l, i) => {
    const number = i + 1;
    const m = metaById.get(l.videoId) || {};

    // субтитры, если выгружены
    let contentHTML = '';
    const vttFile = ['en.vtt', 'en'].map((s) => path.join(SUBS_DIR, `${l.videoId}.${s}`)).find(fs.existsSync);
    if (vttFile) {
      const cues = parseVtt(fs.readFileSync(vttFile, 'utf-8'));
      if (cues.length) {
        contentHTML = transcriptToHtml(cues, l.videoId);
        withSubs++;
      }
    }

    const description = (m.description || '').trim();
    if (!contentHTML && description) {
      contentHTML = `<p>${description.replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`;
    }

    const lesson = {
      number,
      code: l.code,
      title: l.title,
      topic: `YouTube: ${l.section}`,
      section: l.section,
      inTopicNumber: outline.filter((x) => x.section === l.section).indexOf(l) + 1,
      videoId: l.videoId,
      url: `https://youtu.be/${l.videoId}`,
      duration: m.duration || null,
      contentHTML,
      source: 'youtube',
    };

    const dir = path.join(OUT_DIR, String(number).padStart(3, '0'));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'lesson.json'), JSON.stringify(lesson, null, 2), 'utf-8');
    if (!fs.existsSync(path.join(dir, 'notes.md'))) {
      fs.writeFileSync(path.join(dir, 'notes.md'), `# ${l.code} ${l.title}\n\n<!-- Ваши заметки -->\n`, 'utf-8');
    }
    index.push(lesson);
  });

  fs.mkdirSync(path.dirname(INDEX_OUT), { recursive: true });
  fs.writeFileSync(INDEX_OUT, JSON.stringify(index, null, 2), 'utf-8');

  console.log(`\n✅ Готово: ${index.length} уроков → src/lessons-yt/, индекс → dist/lessons-yt/_index.json`);
  console.log(`   с транскриптами: ${withSubs} (чтобы добавить — положи .vtt в scraper/youtube-subs/ и перезапусти)`);
}

main().catch((e) => { console.error('❌', e.message); process.exit(1); });
