# ARCHITECTURE.md — структура проекта и правила кода

## 1. Структура проекта

```text
movie-catalog-api/
├── docs/                          # этот пакет документов (не удалять)
├── prisma/
│   ├── schema.prisma              # структура БД (обязательно по ТЗ)
│   ├── seed.js                    # тестовые данные
│   └── migrations/                # создаётся Prisma, коммитится в git
├── src/
│   ├── app.js                     # сборка Express-приложения (без listen)
│   ├── server.js                  # запуск сервера, graceful shutdown
│   ├── config/
│   │   ├── env.js                 # загрузка и проверка переменных окружения
│   │   └── prisma.js              # единственный экземпляр PrismaClient
│   ├── routes/
│   │   ├── index.js               # сборка всех маршрутов под /api
│   │   ├── auth.routes.js
│   │   ├── users.routes.js
│   │   ├── films.routes.js
│   │   ├── series.routes.js
│   │   ├── genres.routes.js
│   │   ├── directors.routes.js
│   │   └── ratings.routes.js
│   ├── controllers/               # тонкий слой HTTP: взял данные, вызвал сервис, ответил
│   │   ├── auth.controller.js
│   │   ├── users.controller.js
│   │   ├── films.controller.js
│   │   ├── series.controller.js
│   │   ├── genres.controller.js
│   │   ├── directors.controller.js
│   │   └── ratings.controller.js
│   ├── services/                  # бизнес-логика и ВСЯ работа с Prisma
│   │   ├── auth.service.js
│   │   ├── users.service.js
│   │   ├── films.service.js
│   │   ├── series.service.js
│   │   ├── genres.service.js
│   │   ├── directors.service.js
│   │   └── ratings.service.js
│   ├── middleware/
│   │   ├── requireAuth.js
│   │   ├── requireRole.js
│   │   ├── validate.js
│   │   ├── notFound.js
│   │   └── errorHandler.js
│   ├── validators/                # Zod-схемы
│   │   ├── common.schema.js
│   │   ├── auth.schema.js
│   │   ├── users.schema.js
│   │   ├── films.schema.js
│   │   ├── series.schema.js
│   │   ├── genres.schema.js
│   │   ├── directors.schema.js
│   │   └── ratings.schema.js
│   └── utils/
│       ├── AppError.js
│       ├── jwt.js
│       ├── password.js
│       ├── pagination.js
│       └── mappers.js             # приведение данных Prisma к виду из API.md
├── requests.http                  # ручные тесты (REST Client)
├── .env.example
├── .gitignore
├── package.json
└── README.md                      # главный README проекта (создаётся на этапе 12)
```

Требование ТЗ п. 3.7 (routes, controllers, services, middleware, config) выполнено. `validators` и `utils` — дополнительные папки внутри этой логики.

---

## 2. Слои и их ответственность

```text
HTTP-запрос
   │
   ▼
routes ──► middleware (validate → requireAuth → requireRole) ──► controller ──► service ──► Prisma ──► PostgreSQL
                                                                     │              │
                                                                     ▼              ▼
                                                                HTTP-ответ     данные / AppError
   любая ошибка ───────────────────────────────────────────────────────────────► errorHandler
```

| Слой | Делает | НЕ делает |
|------|--------|-----------|
| **routes** | Привязывает метод и URL к цепочке middleware и контроллеру | Не содержит логики |
| **middleware** | Проверка токена, роли, валидация, 404, ошибки | Не лезет в бизнес-логику |
| **controller** | Берёт данные из `req.validated` и `req.user`, вызывает сервис, формирует `res.status().json()` | **Не обращается к Prisma**, не проверяет бизнес-правила |
| **service** | Бизнес-правила, запросы Prisma, бросает `AppError` | Не знает про `req` и `res` |
| **validators** | Описывает форму входных данных | Не ходит в БД |
| **utils/mappers** | Приводит данные к публичному виду (убирает `passwordHash`, плоские жанры) | |

### Порядок middleware в маршруте

Для защищённого маршрута всегда так:

```text
router.post('/', requireAuth, requireRole('admin'), validate({ body: createFilmSchema }), filmsController.create)
```

Сначала аутентификация (401), затем роль (403), затем валидация (400). Так неавторизованный пользователь не узнаёт ничего о формате данных.

Для публичного маршрута (чтение каталога): `validate(...)` и контроллер, без `requireAuth`.

### Порядок в `app.js`

```text
express.json({ limit: '100kb' })
app.use('/api', routes)
notFound
errorHandler            ← всегда последним
```

---

## 3. Зависимости

Устанавливать только эти. Новые библиотеки добавлять нельзя без согласования.

```text
npm install express@5 @prisma/client@6 zod bcryptjs jsonwebtoken dotenv
npm install -D prisma@6
```

| Пакет | Зачем |
|-------|-------|
| `express@5` | Веб-фреймворк. В v5 ошибки из `async`-контроллеров автоматически уходят в errorHandler, оборачивать в try/catch не нужно |
| `@prisma/client@6`, `prisma@6` | ORM и CLI |
| `zod` | Валидация тела, query и params |
| `bcryptjs` | Хеширование паролей |
| `jsonwebtoken` | Выдача и проверка JWT |
| `dotenv` | Загрузка `.env` |

Для разработки используется встроенный `node --watch` (nodemon не нужен).

Если `npm install` пишет, что Prisma 6 не находится, остановиться и спросить, не пытаться ставить Prisma 7 самостоятельно: у неё другая конфигурация.

---

## 4. Соглашения по коду

### Модули (ESM)
- В `package.json`: `"type": "module"`.
- Только `import` / `export`. `require` и `module.exports` запрещены.
- В относительных импортах **расширение `.js` обязательно**: `import { prisma } from '../config/prisma.js'`.
- Prisma Client: `import { PrismaClient } from '@prisma/client'`.
- Экспорты: сервисы и контроллеры как объект (`export const filmsService = { list, getById, create, update, remove }`), утилиты как именованные функции.

### Именование
| Что | Стиль | Пример |
|-----|-------|--------|
| Файлы | `имя.слой.js`, строчные | `films.service.js` |
| Файлы-классы и middleware с глаголом | camelCase / PascalCase | `requireAuth.js`, `AppError.js` |
| Переменные, функции | camelCase | `getById` |
| Константы окружения | UPPER_SNAKE_CASE в `.env` | `JWT_SECRET` |
| Поля JSON | camelCase | `releaseYear` |
| URL | множественное число, строчные | `/api/films` |

### Прочее
- `async/await`, без `.then()`-цепочек.
- Один экземпляр `PrismaClient` из `src/config/prisma.js`.
- Никакого `console.log` с паролями, токенами, хешами. Для служебных сообщений допускается `console.log`/`console.error`.
- Магические числа (лимиты, значения по умолчанию) выносить в константы вверху файла.
- Комментарии только там, где неочевидно «почему». Лишние комментарии не нужны.
- Функции короткие, по одной задаче.

---

## 5. Общие правила API

| Правило | Значение |
|---------|----------|
| Префикс | Все маршруты под `/api` |
| Формат | Только JSON |
| Успешный ответ | `{ "data": ... }`, списки дополнительно `"meta"` |
| Ошибка | `{ "error": { "code", "message", "details" } }` |
| Создание | `201` + созданный объект |
| Чтение, обновление | `200` + объект |
| Удаление | `200` + `{ "data": { "id": N, "deleted": true } }` (единый вариант для всех ресурсов) |
| id в URL | Положительное целое, иначе `400` |

Подробные форматы: `API.md` и `ERRORS_VALIDATION.md`.

---

## 6. Запрещено

- Prisma-запросы в контроллерах и middleware (исключение: `requireAuth` читает пользователя через `users`/`auth`-сервис).
- `req.query = ...` (в Express 5 только для чтения): использовать `req.validated`.
- Возврат записи `User` целиком без mapper или `select`.
- Доверие к `userId`, `role`, `id` из тела запроса.
- Секреты, пароли, токены в коде и в git.
- Выдуманные поля, endpoint-ы и коды ответов, не описанные в документах.
