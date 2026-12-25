# Swagger / OpenAPI: превью для GitHub

Интерактивная документация доступна при запуске приложения:

- Swagger UI: http://localhost:3000/api/docs
- OpenAPI JSON: http://localhost:3000/api/docs-json
- Экспорт спецификации проекта: [openapi.json](openapi.json)

GitHub не запускает интерактивный Swagger UI внутри Markdown. Ниже — статическое превью; полный интерактивный UI доступен локально по ссылке выше.

<details>
<summary>Скриншот Swagger UI</summary>

![Swagger UI](screenshots/swagger-ui.png)

</details>

## Основные группы API

| Группа | Назначение |
| --- | --- |
| Users | Просмотр и удаление пользователей |
| Auth | Запрос и подтверждение кода, профиль, статус авторизации |
| Admin | Профиль администратора, расписание и записи |
| Public | Публичная информация и доступные слоты календаря |
| Slots | Публичные слоты |
| Bookings | Создание и отмена бронирований |

## Быстрый обзор

- `POST /api/auth/request-code` — запрос тестового кода подтверждения телефона.
- `POST /api/auth/verify-code` — подтверждение кода и получение JWT.
- `GET /api/auth/me` — текущий пользователь.
- `GET /api/auth/status` — статус профиля и профиля администратора.
- `POST /api/auth/profile` — обновление профиля.
- `GET /api/users` — список пользователей.
- `DELETE /api/users/{id}` — удаление пользователя.
- `GET /api/admin/me` — данные администратора.
- `PUT /api/admin/schedule` — обновление расписания.
- `GET /api/admin/bookings` — записи календаря администратора.
- `GET /api/public/{slug}` и `GET /api/public/{slug}/slots` — публичный календарь и слоты.
- `POST /api/bookings` — создание бронирования.
- `DELETE /api/bookings/{id}` — отмена бронирования.

Полные схемы запросов, ответов и параметров находятся в [openapi.json](openapi.json) и интерактивном Swagger UI.
