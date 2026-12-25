# Конспект: P.36 Uploading Files to S3 Bucket

## О чём урок
Урок посвящён загрузке файлов в S3-bucket на примере использования Digital Ocean Spaces. Рассматривается интеграция с AWS S3-клиентом через библиотеку Fly System.

## Ключевые тезисы
- Файлы, загруженные на сайт, можно хранить не локально, а на удалённом хранилище, например, на S3.
- Для работы с S3 можно использовать API Digital Ocean Spaces, который совместим с S3.
- В библиотеке Fly System есть официальный AWS S3-адаптер.
- Необходимо добавить в конфигурационный файл запись для поддержки Digital Ocean Spaces.
- Для загрузки файлов нужно настроить параметры подключения к S3, включая ключи доступа и регион.
- Файлы можно загружать через интерфейс сайта, и они будут сохраняться в указанном S3-bucket.

## Термины и функции
- **S3 (Simple Storage Service)** — сервис Amazon для хранения файлов.
- **Digital Ocean Spaces** — сервис Digital Ocean, совместимый с S3.
- **Fly System** — библиотека для работы с файловой системой в PHP.
- **AWS S3 adapter** — адаптер для работы с S3 в библиотеке Fly System.
- **Closure** — анонимная функция в PHP.
- **Config class** — класс для работы с конфигурацией приложения.

## Пример кода
```php
// Пример добавления записи для поддержки Digital Ocean Spaces в контейнер bindings
$container->singleton('filesystem', function () {
    return new Filesystem([
        'adapter' => $this->getAdapter(),
    ]);
});

// Пример настройки параметров подключения к S3
$config['storage']['S3'] = [
    'key' => env('S3_KEY'),
    'secret' => env('S3_SECRET'),
    'region' => env('S3_REGION'),
    'version' => 'latest',
    'endpoint' => 'https://nyc3.digitaloceanspaces.com',
    'bucket' => 'xpenes_receipts',
];
```

## Что запомнить
- Файлы можно хранить на удалённом хранилище, например, на S3.
- Для работы с S3 можно использовать Digital Ocean Spaces и библиотеку Fly System.
- Необходимо настроить параметры подключения к S3, включая ключи доступа и регион.

<!-- summary:yandex -->
