# Конспект: P.35 Implementing Rate Limiting

## О чём урок
В уроке рассматривается техника ограничения частоты запросов к серверу с помощью Redis для защиты приложения от перегрузки. Обсуждается, как правильно реализовывать ограничение запросов, особенно для ресурсоёмких и уязвимых маршрутов.

## Ключевые тезисы
- Ограничение частоты запросов (rate limiting) используется для контроля количества запросов к приложению или API.
- Важно ограничивать запросы только для ресурсоёмких и уязвимых маршрутов, а не для всех запросов.
- Необходимо учитывать баланс между предотвращением злоупотреблений и обеспечением хорошего пользовательского опыта.
- Для реализации простого ограничителя запросов можно использовать Redis.
- Для более надёжной реализации можно использовать пакет Symfony Rate Limiter.
- Существуют разные политики ограничения запросов, такие как фиксированное окно, скользящее окно и токен-ведро.

## Термины и функции
- **Rate limiting** — техника контроля частоты запросов к серверу.
- **Middleware** — промежуточное ПО, которое может быть использовано для ограничения запросов.
- **Redis** — система управления базами данных, которая может быть использована для хранения данных о запросах.
- **Symfony Rate Limiter** — пакет Symfony, который реализует несколько политик ограничения запросов.
- **Fixed window rate limiter** — политика ограничения запросов, которая устанавливает лимиты для заданного временного интервала.

## Пример кода
```php
// Создание нового middleware
class RateLimitMiddleware implements MiddlewareInterface {
    private readonly CacheInterface $cache;
    private readonly ResponseFactoryInterface $responseFactory;

    public function __construct(CacheInterface $cache, ResponseFactoryInterface $responseFactory) {
        $this->cache = $cache;
        $this->responseFactory = $responseFactory;
    }

    public function process(Request $request, Closure $next): Response {
        $clientIp = $request->getServerParams('remote_address');
        $cacheKey = 'rate_limit_' . $clientIp;
        $requests = $this->cache->get($cacheKey);

        if ($requests === null) {
            $requests = 0;
        } else {
            $requests++;
            $this->cache->set($cacheKey, $requests, 60); // Сохраняем на 60 секунд
        }

        if ($requests > 3) {
            return $this->responseFactory->createResponse(429, 'Too many requests');
        }

        return $next($request);
    }
}
```

## Что запомнить
- Rate limiting используется для защиты приложения от перегрузки.
- Ограничивать запросы следует только для ресурсоёмких и уязвимых маршрутов.
- Для реализации rate limiting можно использовать Redis или пакет Symfony Rate Limiter.

<!-- summary:yandex -->
