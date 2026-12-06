# Конспект: 3.19 Active Record Pattern & Intro To Laravel Eloquent

## О чём урок

В уроке рассматривается паттерн Active Record и введение в Laravel Eloquent. Объясняется, как использовать Eloquent для работы с базами данных в PHP.

## Ключевые тезисы

- Active Record — это подход к доступу к данным в базе данных.
- В Active Record таблица или представление базы данных оборачиваются в класс.
- При создании объекта в Active Record добавляется новая строка в таблице.
- Eloquent — это ORM-пакет в Laravel, который реализует паттерн Active Record.
- Eloquent можно использовать вне фреймворка Laravel.
- Для работы с Eloquent необходимо настроить соединение с базой данных.
- Модели в Eloquent имеют доступ к базе данных и используют «магию» для гидратации моделей.
- В Eloquent можно определять методы и свойства для работы с данными.
- В Eloquent можно устанавливать отношения между моделями.
- Laravel использует библиотеку Carbon для работы с датами.

## Термины и функции

- **Active Record** — подход к доступу к данным в базе данных, при котором таблица или представление оборачиваются в класс.
- **Eloquent** — ORM-пакет в Laravel, который реализует паттерн Active Record.
- **Model** — класс в Eloquent, который представляет модель данных в базе данных.
- **Relationship** — связь между моделями в Eloquent.
- **Carbon** — библиотека для работы с датами в PHP.

## Пример кода

```php
// Пример создания соединения с базой данных
$capsule = new Illuminate\Database\Capsule\Manager;
$capsule->addConnection([
    'driver' => 'mysql',
    'username' => env('DB_USERNAME'),
    'password' => env('DB_PASSWORD'),
    'database' => env('DB_DATABASE'),
    'host' => env('DB_HOST'),
    'port' => env('DB_PORT'),
    'charset' => 'utf8mb4',
    'collation' => 'utf8mb4_unicode_ci',
    'prefix' => '',
]);

// Пример создания модели
class Invoice extends Illuminate\Database\Eloquent\Model
{
    protected $table = 'invoices';

    public function items()
    {
        return $this->hasMany('InvoiceItem');
    }
}

// Пример создания отношения между моделями
class InvoiceItem extends Illuminate\Database\Eloquent\Model
{
    protected $table = 'invoice_items';

    public function invoice()
    {
        return $this->belongsTo('Invoice');
    }
}
```

## Что запомнить

- Active Record — это подход к доступу к данным в базе данных.
- Eloquent — это ORM-пакет в Laravel, который реализует паттерн Active Record.
- Модели в Eloquent имеют доступ к базе данны�� и используют «магию» для гидратации моделей.

<!-- summary:yandex -->
