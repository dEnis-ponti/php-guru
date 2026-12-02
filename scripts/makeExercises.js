// makeExercises.js
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const lessonNum = args[0];
const rest = args.slice(1);

if (!lessonNum || rest.length < 2) {
  console.error('Использование: node makeExercises <номер_урока> <файл1> [файл2 ...] <расширение>');
  console.error('Пример:        node makeExercises 05 task1 task2 .js');
  process.exit(1);
}

// последний аргумент — расширение
let ext = rest.pop();
if (!ext.startsWith('.')) ext = '.' + ext;
const files = rest;

const lessonsDir = path.join(process.cwd(), '\\src\\lessons');
if (!fs.existsSync(lessonsDir)) {
  console.error('Папка "lessons" не найдена');
  process.exit(1);
}

// ищем папку урока (например "05" или "lesson-05")
const lessonDirName = fs.readdirSync(lessonsDir).find(name => {
  const full = path.join(lessonsDir, name);
  if (!fs.statSync(full).isDirectory()) return false;
  const m = name.match(/\d+/);
  return m && m[0] === String(Number(lessonNum));
});

if (!lessonDirName) {
  console.error(`Урок ${lessonNum} не найден`);
  process.exit(1);
}

const exercisesDir = path.join(lessonsDir, lessonDirName, 'exercises');
fs.mkdirSync(exercisesDir, { recursive: true });

for (const raw of files) {
  const fileName = raw.endsWith(ext) ? raw : raw + ext;
  const filePath = path.join(exercisesDir, fileName);
  if (fs.existsSync(filePath)) {
    console.log(`уже существует: ${path.relative(process.cwd(), filePath)}`);
    continue;
  }
  fs.writeFileSync(filePath, '');
  console.log(`создан: ${path.relative(process.cwd(), filePath)}`);
}