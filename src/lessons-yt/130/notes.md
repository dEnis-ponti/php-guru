# Конспект: P.29 Set Up Email Verification For New Users

## О чём урок
В уроке рассматривается настройка верификации электронной почты для новых пользователей в PHP с использованием инструментов MailHog и Symfony Mailer.

## Ключевые тезисы
- Использование MailHog для тестирования и отправки писем в локальной среде.
- Подключение и настройка пакета Symfony Mailer для отправки писем.
- Создание класса для подготовки и отправки писем пользователям после регистрации.
- Использование Twig для создания шаблонов писем.
- Настройка промежуточного ПО (middleware) для проверки статуса верификации email пользователя.
- Перенаправление пользователя на страницу с просьбой верифицировать email.

## Термины и функции
- **MailHog** — инструмент для тестирования электронной почты в локальной среде.
- **Symfony Mailer** — пакет для отправки писем в PHP.
- **Twig** — шаблонизатор для PHP, используемый для создания HTML-шаблонов писем.
- **Middleware** — промежуточное ПО в Symfony, которое может выполнять различные задачи, например, проверку статуса пользователя.
- **Container bindings** — настройки контейнера, которые определяют, как будут создаваться и использоваться объекты в приложении.

## Пример кода
```php
// Подключение Symfony Mailer
composer require symfony/mailer

// Настройка интерфейса почты
$container->set('mailer.transport', function ($container) {
    return new Transport($container['mailer.dsn']);
});

// Создание класса для отправки писем
class SignupEmail
{
    private $config;
    private $mailer;
    private $twig;

    public function __construct(Config $config, MailerInterface $mailer, Twig $twig)
    {
        $this->config = $config;
        $this->mailer = $mailer;
        $this->twig = $twig;
    }

    public function send(string $to, string $subject, string $html)
    {
        // Логика отправки письма
    }
}
```

## Что запомнить
- Для верификации email можно использовать MailHog и Symfony Mailer.
- Шаблоны писем можно создавать с помощью Twig.
- Для проверки статуса верификации email пользователя можно использовать middleware.

<!-- summary:yandex -->
