// scripts/generate-index.js
const fs = require('fs');
const path = require('path');

const srcLessonsDir = path.join(__dirname, '../src/lessons');
const distLessonsDir = path.join(__dirname, '../dist/lessons');

const folders = fs.readdirSync(srcLessonsDir)
  .filter(f => /^\d+$/.test(f))
  .sort((a, b) => Number(a) - Number(b));

const lessons = [];

for (const folder of folders) {
  const lessonPath = path.join(srcLessonsDir, folder, 'lesson.json');
  if (fs.existsSync(lessonPath)) {
    const data = fs.readFileSync(lessonPath, 'utf-8');
    const lesson = JSON.parse(data);

    // 🔥 ДОБАВЬ ЭТИ ЛОГИ
    console.log(`📄 Читаю: ${lessonPath}`);
    console.log('🔍 lesson.number:', lesson.number);
    console.log('🔍 lesson.title:', lesson.title);
    console.log('🔍 lesson.topic:', lesson.topic);
    console.log('---');

    // ✅ Убедись, что все нужные поля попадают
    lessons.push({
      number: lesson.number,
      title: lesson.title,         // ← ДОБАВЛЕНО!
      topic: lesson.topic,
      inTopicNumber: lesson.inTopicNumber,
      url: lesson.url,
      contentHTML: lesson.contentHTML
    });
  }
}

if (!fs.existsSync(distLessonsDir)) {
  fs.mkdirSync(distLessonsDir, { recursive: true });
}

fs.writeFileSync(
  path.join(distLessonsDir, '_index.json'),
  JSON.stringify(lessons, null, 2),
  'utf-8'
);

console.log(`✅ _index.json создан: ${lessons.length} уроков`);
