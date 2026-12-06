# Конспект: 3.1 Unit Testing - PHPUnit Part 1

## О чём урок
В уроке рассматривается использование PHPUnit для написания модульных тестов в PHP. Объясняется установка PHPUnit через Composer, создание конфигурационного файла и написание тестов для класса Router.

## Ключевые тезисы
- Установка PHPUnit через Composer как dev-зависимость.
- Создание конфигурационного файла PHPUnit в формате XML.
- Настройка параметров тестирования в конфигурационном файле.
- Организация тестов в отдельных директориях.
- Использование аннотаций или префикса `test` для методов тестирования.
- Написание тестов для проверки регистрации маршрутов в классе Router.
- Применение утверждений (assertions) для проверки ожидаемых результатов.
- Использование метода `setup` для общего подготовительного кода перед тестами.

## Термины и функции
- **PHPUnit** — фреймворк для тестирования PHP.
- **Composer** — менеджер зависимостей для PHP.
- **dev-зависимость** — зависимость, используемая для разработки.
- **Конфигурационный файл PHPUnit** — XML-файл с настройками тестирования.
- **Модульный тест** — тест, проверяющий отдельный модуль или класс.
- **Утверждения (assertions)** — методы для проверки ожидаемых результатов в тестах.
- **Метод `setup`** — метод, вызываемый перед каждым тестом для подготовки данных или объектов.

## Пример кода
```php
<?php
class RouterTest extends PHPUnit_Framework_TestCase {
    protected $router;

    protected function setUp() {
        $this->router = new Router();
    }

    public function testItRegistersARoute() {
        $this->router->register('GET', 'users', ['UsersController', 'index']);
        $this->assertEquals(['GET' => ['users' => 'UsersController@index']], $this->router->routes());
    }

    public function testItRegistersAGetRoute() {
        $this->router->register('GET', 'users', ['UsersController', 'index']);
        $this->assertEquals(['GET' => ['users' => 'UsersController@index']], $this->router->routes());
    }

    public function testItRegistersAPostRoute() {
        $this->router->register('POST', 'store', ['UsersController', 'store']);
        $this->assertEquals(['POST' => ['store' => 'UsersController@store']], $this->router->routes());
    }

    public function testThereAreNoRoutesWhenRouterIsCreated() {
        $this->assertEmpty($this->router->routes());
    }
}
```

## Что запомнить
- PHPUnit — мощный инструмент для тестирования PHP-приложений.
- Модульные тесты помогают находить и исправлять ошибки в коде.
- Использование аннотаций или префикса `test` для методов тестирования упрощает их обнаружение.
- Метод `setup` позволяет централизовать подготовительный код перед тестами.

<!-- summary:yandex -->
