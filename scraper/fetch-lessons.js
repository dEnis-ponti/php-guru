// scraper/fetch-lessons.js
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');

/**
 * Парсит один урок по URL
 * @param {Object} lessonMeta - метаданные урока (из lesson-urls.json)
 */
async function fetchLesson(lessonMeta) {
  const { number, title: menuTitle, url, topic, inTopicNumber } = lessonMeta;

  try {
    const response = await axios.get(url);
    const $ = cheerio.load(response.data);

    // 🔹 Пытаемся получить реальный заголовок со страницы
    let pageH1 = $('main h1').first().text().trim();
    if (!pageH1) {
      pageH1 = null;
    }

    // 🔹 Приоритет: h1 со страницы → название из меню → fallback
    const title = pageH1 || menuTitle || 'Без названия';

    // 🔹 Основной контент урока
    let $content = $('div[data-w="cont/pane"]').first();
    if (!$content.length) {
      console.warn(`⚠️ Контент не найден для: ${url}`);
      $content = $('<p>Контент урока недоступен.</p>');
    }

    // 🔹 Очистка HTML от служебных атрибутов и классов
    $content.find('*').each((i, el) => {
      const $el = $(el);
      // Удаляем все data-* атрибуты, кроме data-e
      Object.keys($el[0].attribs).forEach(attr => {
        if (attr.startsWith('data-') && attr !== 'data-e') {
          $el.removeAttr(attr);
        }
      });
      // Удаляем CSS-классы вида "-t", "m-javascript", "b1" и т.п.
      if ($el.attr('class') && /[- ]t|m-|-n|b\d/g.test($el.attr('class'))) {
        $el.removeAttr('class');
      }
    });

    const contentHTML = $content.html() || '<p>Контент отсутствует.</p>';

    return {
      number,
      title,           // ✅ Теперь точно есть нормальное название
      topic,
      inTopicNumber,
      url,
      contentHTML,
    };
  } catch (err) {
    console.error(`❌ Ошибка при загрузке ${url}:`, err.message);
    return null;
  }
}

async function run() {
  const urlsFile = path.join(__dirname, 'lesson-urls.json');
  if (!fs.existsSync(urlsFile)) {
    console.error('❗ Файл lesson-urls.json не найден.');
    console.error('📌 Сначала запустите: node scraper/fetch-lesson-urls.js');
    return;
  }

  const lessonList = JSON.parse(fs.readFileSync(urlsFile, 'utf-8'));
  const lessonsDir = path.join(__dirname, '../src/lessons');

  for (let i = 0; i < lessonList.length; i++) {
    const lessonMeta = lessonList[i];
    const data = await fetchLesson(lessonMeta);
    if (!data) continue;

    // 🔹 Папка: 01, 02...
    const folderName = String(data.number).padStart(2, '0');
    const folderPath = path.join(lessonsDir, folderName);
    fs.mkdirSync(folderPath, { recursive: true });
    fs.mkdirSync(path.join(folderPath, 'exercises'), { recursive: true });

    // 🔹 Сохраняем lesson.json
    const lessonFile = path.join(folderPath, 'lesson.json');
    fs.writeFileSync(lessonFile, JSON.stringify(data, null, 2), 'utf-8');

    // 🔹 Создаём notes.md, если нет
    const notesFile = path.join(folderPath, 'notes.md');
    if (!fs.existsSync(notesFile)) {
      fs.writeFileSync(notesFile, `# ${data.title}\n\n<!-- Ваши заметки -->\n`, 'utf-8');
    }

    console.log(`✅ [${data.topic}] Урок ${data.number}: ${data.title}`);
  }

  console.log('\n🎉 Все уроки успешно сохранены!');
}

run();
