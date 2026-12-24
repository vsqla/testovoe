# Сервис онлайн-записи (прототип)

Стек: **NestJS 11 + SQLite (`better-sqlite3`) + Quasar 2 (Vue 3 / Vite)**.
Тестовый код подтверждения телефона: **0000**.

## Запуск

```bash
npm install
cp backend/.env.example backend/.env   # в Windows: copy backend\.env.example backend\.env
```

В трёх терминалах (из корня проекта):

```bash
npm run dev:mock       # локальная имитация внешней системы, :4000
npm run dev:backend    # NestJS API + Swagger, :3000
npm run dev:frontend   # Quasar SPA, :9000 (прокси /api -> :3000)
```

- Приложение: http://localhost:9000
- Swagger UI: http://localhost:3000/api/docs (OpenAPI JSON: `/api/docs-json`)
- Журнал принятых webhook: http://localhost:4000/events (файл `mock-webhook/received.jsonl`)

База SQLite создаётся автоматически при первом запуске: `backend/data/app.sqlite`.

## Демо-сценарий

1. Откройте http://localhost:9000 → **«Зарегистрироваться»** (имя, фамилия, телефон, бизнес).
2. На странице расписания выберите дни, время, формат («индивидуальный» или «групповой» + максимум участников), нажмите **«Сохранить расписание»** и скопируйте ссылку `/book/<slug>`.
3. Откройте ссылку в другой вкладке/браузере (или инкогнито) → выберите дату и слот → введите имя, фамилию, телефон → получите код → введите **0000** → подтвердите запись.
4. Проверьте http://localhost:4000/events — там появятся `booking.created` и `booking.cancelled` с HMAC-подписью.
5. В разделе **«Клиент»** (код **0000**) посмотрите все записи и отмените одну — слот снова станет доступен.
6. Админ и клиент могут быть авторизованы одновременно в одном браузере: токены хранятся раздельно (`admin_token`, `client_token`).

## Защита от перебронирования

Создание записи выполняется в транзакции SQLite `BEGIN IMMEDIATE`: внутри транзакции пересчитывается число подтверждённых записей на слот и проверяется вместимость; при превышении возвращается `409 Conflict`. Дополнительно partial unique index не позволяет создать две активные индивидуальные записи на один слот, а также запрещает клиенту занимать одинаковое время у разных администраторов.

Отмена — это смена статуса на `cancelled`, поэтому доступность (считающая только `confirmed`) сразу восстанавливается.

## Webhook

События `booking.created` / `booking.cancelled` отправляются на `WEBHOOK_URL` после коммита с заголовками `X-Event`, `X-Delivery-Id`, `X-Signature: sha256=<HMAC-SHA256(body, WEBHOOK_SECRET)>`. До 3 попыток, таймаут 1,5 с; результат и ошибки сохраняются в таблице `webhook_deliveries`. Сбой приёмника не откатывает запись.

## Проверки

```bash
npm test        # юнит-тесты утилит времени/слотов
npm run test:e2e # полный e2e-сценарий + параллельная запись на последнее место + Swagger
npm run build:backend && npm run build:frontend
```

## Структура

- `backend/src/` — модули `database`, `auth`, `users`, `admin`, `slots`, `bookings`, `webhooks`, `common`; Swagger собирается из декораторов контроллеров и DTO в `app.factory.ts`.
- `frontend/src/` — `pages/` (регистрация, вход, расписание, календарь по ссылке, кабинет клиента), `services/api.ts`, `stores/auth.ts`, `router/`.
- `mock-webhook/` — нулевая зависимость, локальный приёмник webhook.
