// scraper/fetch-lesson-urls.js
const axios = require('axios');
const fs = require('fs');           // ✅ Правильно: fs для записи файлов
const path = require('path');       // Добавим path, если понадобится
const cheerio = require('cheerio');

const baseUrl = 'https://code.mu/ru/javascript/book/prime/';

async function fetchLessonUrls() {
  try {
    const response = await axios.get(baseUrl);
    const $ = cheerio.load(response.data);

    const lessons = [];
    const topicsMap = {};

    // Извлекаем все разделы (h2) и их уроки
    $('div[data-w="menu/pane"] > h2').each((i, h2) => {
      const topicTitle = $(h2).text().trim();
      const sectionDiv = $(h2).next('div[data-msect]');
      const topicKey = $(sectionDiv).attr('data-msect');

      // Сохраняем соответствие для будущего использования
      if (topicKey) {
        topicsMap[topicKey] = topicTitle;
      }

      $(sectionDiv).find('a[data-mless]').each((j, a) => {
        const title = $(a).find('[data-e="text"]').text().trim();
        const href = $(a).attr('href');
        const url = new URL(href, baseUrl).href;

        lessons.push({
          number: lessons.length + 1,
          title,
          url,
          topic: topicTitle,
          topicKey,
          inTopicNumber: j + 1,
        });
      });
    });

    // ✅ Создаём папку scraper, если её нет
    if (!fs.existsSync('scraper')) {
      fs.mkdirSync('scraper', { recursive: true });
    }

    // Сохраняем данные
    fs.writeFileSync(
      'scraper/lesson-urls.json',
      JSON.stringify(lessons, null, 2),
      'utf-8'
    );

    fs.writeFileSync(
      'scraper/topics-map.json',
      JSON.stringify(topicsMap, null, 2),
      'utf-8'
    );

    console.log(`✅ Найдено уроков: ${lessons.length}`);
    console.log('📌 Список сохранён в scraper/lesson-urls.json');
    console.log('📌 Карта тем сохранена в scraper/topics-map.json');
  } catch (err) {
    console.error('❌ Ошибка при загрузке оглавления:', err.message);
    console.error('💡 Убедитесь, что сайт доступен и не блокирует запросы.');
  }
}

fetchLessonUrls();
