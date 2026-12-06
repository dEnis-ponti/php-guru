# Конспект: 3.4 DI Container With & Without Reflection API

## О чём урок
В уроке рассматривается создание простого контейнера для внедрения зависимостей (DI Container) в PHP с использованием PSR-11. Объясняется, как реализовать базовый DI контейнер, который может разрешать зависимости классов.

## Ключевые тезисы
- DI Container — это класс, который содержит информацию о других классах и может разрешать их с зависимостями.
- Для реализации DI Container используется PSR-11, который предоставляет необходимые интерфейсы и рекомендации.
- В PHP уже существуют готовые реализации DI Container, такие как PHPDI.
- Для создания DI Container необходимо определить методы get и has, а также реализовать метод set для добавления записей.
- PSR-11 не определяет, как должны храниться записи в контейнере, поэтому разные фреймворки и библиотеки могут использовать разные методы.
- Пример реализации DI Container включает создание класса Container, который реализует интерфейс Container из PSR-11.
- В примере используется callback-based binding для создания объектов классов.

## Термины и функции
- **DI Container (Dependency Injection Container)** — класс, который содержит информацию о других классах и может разрешать их с зависимостями.
- **PSR-11** — набор интерфейсов и рекомендаций для реализации DI Container.
- **get method** — метод, который используется для получения класса из контейнера.
- **has method** — метод, который используется для проверки наличия записи в контейнере.
- **set method** — метод, который используется для добавления записи в контейнер.
- **callback-based binding** — метод создания объектов классов с использованием callback-функций.

## Пример кода
```php
class Container implements ContainerInterface {
    private $entries = [];

    public function set(string $id, callable $concrete): void {
        $this->entries[$id] = $concrete;
    }

    public function has(string $id): bool {
        return isset($this->entries[$id]);
    }

    public function get(string $id) {
        if (!$this->has($id)) {
            throw new NotFoundException();
        }
        $entry = $this->entries[$id];
        return $entry($this);
    }
}
```

## Что запомнить
- DI Container позволяет упростить работу с зависимостями классов, разрешая их автоматически.
- Для реализации DI Container можно использовать PSR-11.
- Пример реализации DI Container включает создание класса Container, который реализует интерфейс Container из PSR-11 и использует callback-based binding для создания объектов классов.

<!-- summary:yandex -->
