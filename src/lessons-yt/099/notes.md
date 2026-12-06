# Конспект: 3.31 Create & Run CLI Commands With Symfony Console

## О чём урок
В уроке рассматривается создание консольного приложения с помощью Symfony Console для выполнения команд Doctrine ORM и миграции, а также для добавления пользовательских команд.

## Ключевые тезисы
- Создание CLI-инструмента для выполнения команд Doctrine ORM и миграции.
- Использование Symfony Console для создания консольного интерфейса.
- Извлечение частей из существующего приложения для использования в новом файле.
- Регистрация пользовательских команд в Symfony Console.
- Добавление миграционных команд в список доступных команд.
- Использование зависимости для получения EntityManager.
- Регистрация пользовательских команд через метод `addCommands`.
- Создание собственного класса команды для выполнения пользовательских задач.

## Термины и функции
- **Symfony Console** — компонент Symfony для создания консольных интерфейсов.
- **Doctrine ORM** — инструмент для работы с базами данных в PHP.
- **Migration** — процесс изменения структуры базы данных.
- **Entity Manager** — менеджер сущностей в Doctrine ORM.
- **Custom Commands** — пользовательские команды в Symfony Console.

## Пример кода
```php
// Создание нового приложения
$app = require 'bootstrap.php';

// Получение EntityManager
$entityManager = $app->getContainer()->get('entity_manager');

// Регистрация команд
$app->addCommands([
    new Doctrine\ORM\Tools\Console\Command\ConvertDoctrineSchemaCommand(),
    new Doctrine\DBAL\Tools\Console\Command\RunSqlCommand(),
]);

// Добавление пользовательской команды
$app->addCommands(new MyCommand());
```

## Что запомнить
- Symfony Console позволяет создавать консольные приложения для выполнения различных задач.
- Для работы с Doctrine ORM и миграциями можно использовать соответствующие команды.
- Пользовательские команды можно зарегистрировать в Symfony Console для выполнения собственных задач.

<!-- summary:yandex -->
