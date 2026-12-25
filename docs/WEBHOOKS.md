# Webhook и логи доставки

По сборке, конфигурации и основным сценариям использования см. [docs/GUIDE.md](GUIDE.md).

## Где посмотреть логи

Есть три места, в зависимости от того, что нужно проверить:

<details>
<summary>Пример консоли локального mock-webhook</summary>

![Консоль mock-webhook](screenshots/mock-webhook-console.png)

</details>

| Источник | Что содержит | Как посмотреть |
| --- | --- | --- |
| **`mock-webhook/received.jsonl`** | Все запросы, которые принял локальный приёмник: дата приёма, заголовки `X-Event`, `X-Delivery-Id`, `X-Signature` и полный JSON payload | `Get-Content mock-webhook\received.jsonl -Tail 20` (PowerShell) или `GET http://localhost:4000/events` |
| **Таблица `webhook_deliveries` в `backend/data/app.sqlite`** | JOURNAL всех отправок бэка, включая **недоставленные**: `status` (`pending`/`sent`/`failed`), число попыток, текст ошибки | `sqlite3 backend\data\app.sqlite "select id, event, status, attempts, last_error, created_at from webhook_deliveries order by id desc limit 20;"` (если `sqlite3` нет, откройте файл любым SQLite-браузером) |
| **Консоль NestJS** | Предупреждение `WebhooksService: Webhook <event> для брони #<id> не доставлен: <ошибка>` при исчерпании попыток; в консоли `mock-webhook` краткая строка `[webhook] <event> booking #<id> (<date> <time>)` | Терминал, где запущен `npm start` / `npm run dev:backend` и `npm run dev:mock` |

Путь к БД переопределяется переменной `DB_PATH` в `backend/.env`.
Файл `mock-webhook/received.jsonl` создаётся при первом запросе, добавляется по одной строке JSON на событие и не очищается автоматически (в `.gitignore`).

### Как поднять локальный приёмник

```bash
npm run dev:mock   # http://localhost:4000/webhook, просмотр: http://localhost:4000/events
```

Порт мока меняется через `MOCK_PORT` (по умолчанию `4000`).
Адрес и секрет отправки задаются в `backend/.env`:

```env
WEBHOOK_URL=http://localhost:4000/webhook
WEBHOOK_SECRET=dev-webhook-secret-change-me
```

Если `WEBHOOK_URL` не задан, бэк по умолчанию стучится на `http://localhost:4000/webhook`.

## События

| Событие | Когда отправляется | Кому / зачем |
| --- | --- | --- |
| `booking.created` | Клиент подтвердил запись (после коммита транзакции) | Уведомление администратору о новой записи |
| `booking.cancelled` | Клиент отменил свою запись | Уведомление администратору об отмене |
| `booking.cancelled_by_admin` | Администратор принудительно удалил занятия с записями (`PUT /api/admin/schedule` с `force: true`) | **Отдельное событие для SMS ученику**; отправляется по одному событию на каждую отменённую бронь |

Событие `booking.cancelled_by_admin` не подменяет обычную отмену клиентом: при force-удалении расписания затронутые брони переводятся в `cancelled` в той же транзакции, а после коммита для каждой из них уходит отдельный webhook с телефоном ученика.

## Формат запроса

`POST <WEBHOOK_URL>`, `Content-Type: application/json`.

Заголовки:

- `X-Event` — имя события;
- `X-Delivery-Id` — UUID одной доставки;
- `X-Signature` — `sha256=<HMAC-SHA256(body, WEBHOOK_SECRET)>` в hex.

Тело (пример для `booking.cancelled_by_admin`):

```json
{
  "event": "booking.cancelled_by_admin",
  "deliveryId": "7f2b3f3c-0e2d-4f6b-9d1f-8c7a2b1e4d55",
  "bookingId": 12,
  "admin": {
    "id": 1,
    "adminName": "Иван",
    "businessName": "Студия",
    "slug": "ivan-studiya"
  },
  "client": {
    "id": 3,
    "firstName": "Пётр",
    "lastName": "Ученик",
    "phone": "79993004050"
  },
  "date": "2026-12-28",
  "startTime": "11:00",
  "endTime": "12:00",
  "format": "individual",
  "status": "cancelled",
  "createdAt": "2026-12-25T10:00:00.000Z",
  "cancelledAt": "2026-12-25T13:20:00.000Z"
}
```

Поля `client.phone`, `date` и `startTime` — то, что нужно для SMS ученику и подстановки в текст сообщения.

## Надёжность

- Доставка выполняется **после коммита** брони/расписания; ошибка приёмника не откатывает операцию и не роняет ответ API.
- До **3 попыток** с задержками `0 / 150 / 400 мс`, таймаут одного запроса — **1,5 с**.
- Каждая попытка фиксируется одной строкой в `webhook_deliveries`: при успехе `status = 'sent'`, при провале `status = 'failed'` и заполняется `last_error`.
- Ручная повторная отправка из БД не реализована; для проверки интеграции пересоздайте событие или повторите действие в интерфейсе.

## Связанные файлы

- `backend/src/webhooks/webhooks.service.ts` — формирование payload, подпись, ретраи, запись в `webhook_deliveries`.
- `backend/src/bookings/bookings.service.ts` — вызовы `booking.created` и `booking.cancelled`.
- `backend/src/admin/admin.service.ts` — защита от удаления занятий с записями и вызов `booking.cancelled_by_admin`.
- `backend/src/database/schema.sql` — схема таблицы `webhook_deliveries`.
- `mock-webhook/index.js` — локальный приёмник, `received.jsonl` и `GET /events`.
- `backend/test/app.e2e-spec.ts` — e2e-проверка событий, включая force-удаление.
