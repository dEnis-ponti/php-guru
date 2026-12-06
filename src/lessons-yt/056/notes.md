# Конспект: 2.22 Iterable Data Type & Iterators

## О чём урок
В уроке рассматривается использование итераторов в PHP для работы с объектами и массивами, а также реализация пользовательских итераторов. Обсуждаются встроенные итераторы PHP и их применение.

## Ключевые тезисы
- В PHP можно использовать цикл `foreach` для перебора массивов и объектов.
- По умолчанию `foreach` перебирает все видимые свойства объекта.
- Для более специфичного перебора объектов можно реализовать интерфейсы `Iterator` или `IteratorAggregate`.
- Интерфейс `Iterator` имеет методы `current`, `next`, `key`, `valid` и `rewind`.
- Интерфейс `IteratorAggregate` имеет метод `getIterator`, который возвращает итератор или экземпляр интерфейса `Traversable`.
- В PHP 7.1 появился псевдотип `iterable`, который можно использовать для указания, что аргумент может быть любым итерируемым типом.
- Использование итераторов позволяет реализовать ленивую загрузку и снизить использование памяти.

## Термины и функции
- `foreach` — цикл для перебора массивов и объектов.
- `Iterator` — интерфейс для реализации пользовательских итераторов.
- `IteratorAggregate` — интерфейс для получения итератора.
- `current`, `next`, `key`, `valid`, `rewind` — методы интерфейса `Iterator`.
- `getIterator` — метод интерфейса `IteratorAggregate`.
- `iterable` — псевдотип в PHP 7.1 для указания итерируемых типов.

## Пример кода
```php
class InvoiceCollection {
    private $invoices;

    public function __construct(array $invoices) {
        $this->invoices = $invoices;
    }

    public function rewind() {
        reset($this->invoices);
    }

    public function valid() {
        return current($this->invoices) !== false;
    }

    public function current() {
        return current($this->invoices);
    }

    public function next() {
        next($this->invoices);
    }

    public function key() {
        return key($this->invoices);
    }
}
```

## Что запомнить
- Итераторы позволяют более гибко управлять перебором объектов и массивов.
- Для реализации пользовательских итераторов можно использовать интерфейсы `Iterator` и `IteratorAggregate`.
- В PHP 7.1 появился псевдотип `iterable`, упрощающий работу с итерируемыми типами.

<!-- summary:yandex -->
