# TASKS.md — этапы разработки и готовые промпты

Каждый этап: **промпт для вставки → результат → «Готово, когда» → проверка → коммит**.

Все пути в промптах указаны относительно корня проекта `movie-catalog-api/`. Документы лежат в `docs/`.

---

## Рекомендации по выбору модели

Название модели зависит от того, что доступно в твоей IDE. Ориентируйся на уровень.

| Уровень | Когда брать | Этапы |
|---------|-------------|-------|
| **Сильная модель** (рассуждающая, топовая из доступных) | Всё, где ошибка ломает безопасность или архитектуру | 2 (схема БД), 4 (ошибки), 5 (auth), 11 (отладка), 13 (аудит) |
| **Быстрая модель** (средняя, дешёвая) | Однотипный код по готовому шаблону | 1, 3, 6, 8, 9, 10, 12 |
| **Сильная для первого CRUD, потом быстрая** | Первый CRUD задаёт шаблон для остальных | 7 (Film) сильной, затем 6 и 8 быстрой по образцу |

Практический совет: если быстрая модель два раза подряд не справилась, переключайся на сильную, а не переписывай промпт в пятый раз.

---

## Этап 0. Загрузка контекста (мастер-промпт)

**Модель:** любая. **Когда:** в начале КАЖДОЙ новой сессии/чата, перед промптом этапа.

```text
Ты помогаешь мне сделать курсовую работу: REST API «Каталог фильмов и сериалов»
на Node.js, Express 5, Prisma 6, PostgreSQL, JavaScript ES Modules.

Прежде чем что-либо делать, прочитай ВСЕ файлы в папке docs/:
README.md, TASKS.md, ARCHITECTURE.md, SCHEMA.md, API.md, AUTH_RBAC.md,
ERRORS_VALIDATION.md, SETUP_SEED.md, TESTING_DEFENSE.md.

ЖЁСТКИЕ ПРАВИЛА:
1. Эти документы — единственный источник правды. Не придумывай поля, endpoint-ы,
   коды ответов, библиотеки и структуру папок, которых там нет.
2. Если чего-то не хватает или два документа противоречат друг другу, ОСТАНОВИСЬ
   и задай мне вопрос. Не гадай и не выбирай «наиболее вероятный» вариант молча.
3. Делай ТОЛЬКО тот этап, который я назову. Не переходи к следующему сам.
4. Не добавляй функции «заодно» (Helmet, rate limit, Docker, тесты, frontend),
   если я об этом не просил.
5. Код: ES Modules, в импортах всегда указывай расширение .js, без TypeScript,
   без CommonJS (require/module.exports запрещены).
6. Никогда не возвращай passwordHash в ответах и не логируй пароли и токены.
7. После выполнения этапа выведи: список созданных и изменённых файлов,
   команды для проверки, и что именно мне проверить руками.
8. Ничего не коммить сам. Коммит делаю я.

Ответь коротко: «Документы прочитал», перечисли 3 самых важных правила из них
и жди названия этапа.
```

**Готово, когда:** агент подтвердил прочтение и задал вопросы, если они есть.

---

## Этап 1. Каркас проекта

**Модель:** быстрая. **Файлы-источники:** `ARCHITECTURE.md`, `SETUP_SEED.md`.

```text
Этап 1: каркас проекта.

Прочитай docs/ARCHITECTURE.md и docs/SETUP_SEED.md и сделай:

1. Инициализируй npm-проект (package.json) с "type": "module", именем
   "movie-catalog-api", engines.node ">=20".
2. Установи зависимости строго по списку из ARCHITECTURE.md (раздел «Зависимости»),
   с закреплёнными мажорными версиями: express@5, prisma@6 и @prisma/client@6.
3. Создай структуру папок и ПУСТЫЕ файлы-заготовки ровно как в ARCHITECTURE.md
   (раздел «Структура проекта»). Папку docs/ не трогай.
4. Создай .gitignore и .env.example с содержимым из SETUP_SEED.md.
5. Реализуй src/config/env.js: загрузка dotenv, проверка переменных через Zod,
   падение при старте с понятным сообщением, если переменной нет или JWT_SECRET
   короче 32 символов.
6. Реализуй src/app.js (express.json с лимитом 100kb, подключение src/routes/index.js
   по пути /api) и src/server.js (listen на PORT, корректное закрытие по SIGINT/SIGTERM).
7. Реализуй GET /api/health, который возвращает 200 и { "data": { "status": "ok" } }.
8. Добавь npm-скрипты из SETUP_SEED.md (раздел «npm-скрипты»).
9. Выполни git init (без коммита).

НЕ создавай Prisma-схему, auth и бизнес-логику: это следующие этапы.
```

**Готово, когда:**
- `npm run dev` запускает сервер без ошибок.
- `GET http://localhost:3000/api/health` → `200` и `{"data":{"status":"ok"}}`.
- Без `.env` сервер падает с понятным сообщением.
- `.env` в `.gitignore`.

**Проверка:** `npm run dev`, затем `curl http://localhost:3000/api/health`.
**Коммит:** `chore: project skeleton`

---

## Этап 2. Prisma-схема и миграция

**Модель:** сильная. **Файлы-источники:** `SCHEMA.md`, `SETUP_SEED.md`.

```text
Этап 2: схема БД и миграция.

Прочитай docs/SCHEMA.md.

1. Создай prisma/schema.prisma ТОЧНО по SCHEMA.md: модели User, Director, Genre,
   Film, Series, FilmGenre, SeriesGenre, Rating, enum Role, enum SeriesStatus,
   все связи, @@unique, @@index и правила onDelete. Ничего не добавляй и не убирай.
2. Реализуй src/config/prisma.js: единый экземпляр PrismaClient и экспорт.
3. Скажи мне команды для создания БД movie_catalog (см. SETUP_SEED.md) и жди,
   пока я подтвержу, что БД создана и DATABASE_URL в .env верный.
4. После моего подтверждения выполни: npx prisma validate, затем
   npx prisma migrate dev --name init, затем npx prisma generate.
5. Покажи содержимое созданной миграции кратко: какие таблицы и ограничения создались.

Если npx prisma validate выдаёт ошибки, исправь схему, не меняя смысл SCHEMA.md,
и скажи мне, что именно исправил.
```

**Готово, когда:**
- `npx prisma validate` без ошибок.
- Папка `prisma/migrations/` содержит миграцию `init`.
- В `npx prisma studio` видны все таблицы.

**Проверка:** `npx prisma studio`, `npx prisma migrate status` («Database schema is up to date»).
**Коммит:** `feat: prisma schema and initial migration`

---

## Этап 3. Seed-данные

**Модель:** быстрая. **Файлы-источники:** `SETUP_SEED.md`.

```text
Этап 3: seed-скрипт.

Прочитай docs/SETUP_SEED.md, раздел «Seed-данные».

Реализуй prisma/seed.js:
- ИДЕМПОТЕНТНЫЙ: повторный запуск не создаёт дубликаты и не падает (используй upsert
  или поиск перед созданием по уникальным полям).
- Админ создаётся из ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME в .env,
  пароль хешируется bcryptjs с BCRYPT_SALT_ROUNDS.
- Тестовый пользователь user@example.com с паролем из SETUP_SEED.md.
- Жанры, режиссёры, фильмы, сериалы и несколько оценок по таблице из SETUP_SEED.md.
- В конце выводит в консоль сводку: сколько записей каждого типа, и логины
  тестовых аккаунтов (пароли НЕ выводить).
- Закрывает соединение (prisma.$disconnect) и при ошибке завершается с кодом 1.

Добавь в package.json секцию "prisma": { "seed": "node prisma/seed.js" }
и скрипт "db:seed". Запусти seed дважды и покажи, что второй запуск не создал дублей.
```

**Готово, когда:**
- `npm run db:seed` отрабатывает два раза подряд без ошибок и дублей.
- В Prisma Studio видны админ, пользователь, жанры, фильмы, сериалы, оценки.
- В таблице `User` в колонке `passwordHash` лежит хеш вида `$2a$...`, а не пароль.

**Коммит:** `feat: database seed`

---

## Этап 4. Инфраструктура: ошибки, валидация, 404

**Модель:** сильная. **Файлы-источники:** `ERRORS_VALIDATION.md`, `ARCHITECTURE.md`.

```text
Этап 4: общая инфраструктура ошибок и валидации.

Прочитай docs/ERRORS_VALIDATION.md и docs/ARCHITECTURE.md и реализуй:

1. src/utils/AppError.js: класс с statusCode, code, message, details
   и статические фабрики (badRequest, unauthorized, forbidden, notFound, conflict).
2. src/middleware/notFound.js: любой неизвестный маршрут даёт 404 в формате ошибки.
3. src/middleware/errorHandler.js: централизованная обработка в порядке из
   ERRORS_VALIDATION.md (Zod → 400, невалидный JSON → 400, AppError, Prisma
   P2002 → 409, P2025 → 404, P2003 → 409, ошибки JWT → 401, всё остальное → 500).
   В production в ответе 500 нет stack и внутренних деталей. Лог ошибок в консоль
   без паролей и токенов.
4. src/middleware/validate.js: фабрика validate({ body, query, params }) со Zod-схемами.
   ВАЖНО для Express 5: req.query доступен только для чтения, поэтому результат
   валидации кладём в req.validated = { body, query, params }, а контроллеры
   читают данные только оттуда.
5. src/utils/pagination.js: разбор page/limit (по умолчанию 1 и 10, максимум 50)
   и сборка meta { page, limit, total, totalPages }.
6. src/validators/common.schema.js: idParamSchema (положительное целое) и paginationQuerySchema.
7. Подключи notFound и errorHandler в src/app.js ПОСЛЕ маршрутов.

Для проверки временно НЕ создавай новых endpoint-ов: покажи, как проверить
404 на несуществующем URL и 400 на кривом JSON через curl.
```

**Готово, когда:**
- `GET /api/nope` → `404` в формате ошибки.
- `POST /api/health` с телом `{bad json` → `400`, а не `500`.
- В коде нигде нет `try/catch` с ручным `res.status(500)` (всё через errorHandler).

**Коммит:** `feat: error handling and validation infrastructure`

---

## Этап 5. Аутентификация и роли

**Модель:** сильная. **Файлы-источники:** `AUTH_RBAC.md`, `API.md` (раздел Auth), `ERRORS_VALIDATION.md`.

```text
Этап 5: регистрация, вход, JWT, роли.

Прочитай docs/AUTH_RBAC.md, раздел Auth в docs/API.md и docs/ERRORS_VALIDATION.md.

Реализуй по слоям routes → controllers → services:
1. src/utils/password.js (hashPassword, verifyPassword на bcryptjs) и
   src/utils/jwt.js (signToken, verifyToken; payload и срок жизни из AUTH_RBAC.md).
2. src/validators/auth.schema.js: register (email, name, password) и login.
3. src/services/auth.service.js: register (роль ВСЕГДА user, поле role из тела
   игнорируется), login (одинаковое сообщение об ошибке для неверного email и
   неверного пароля), me.
4. src/controllers/auth.controller.js и src/routes/auth.routes.js:
   POST /api/auth/register, POST /api/auth/login, GET /api/auth/me.
5. src/middleware/requireAuth.js: проверка заголовка Authorization: Bearer <token>,
   верификация, загрузка пользователя из БД, запись в req.user = { id, email, name, role }.
   Нет токена, битый токен, истёкший токен или пользователь удалён → 401.
6. src/middleware/requireRole.js: requireRole('admin') и requireRole('user','admin');
   недостаточная роль → 403. Если req.user нет, то 401.
7. Подключи auth-маршруты в src/routes/index.js.

Требования безопасности: passwordHash никогда не попадает в ответы и логи
(используй select или mapper toPublicUser). Не принимай role и userId из тела запроса.

В конце покажи curl-команды: регистрация, регистрация с "role":"admin" в теле
(в ответе должна быть роль user), логин, /me с токеном и без токена.
```

**Готово, когда:**
- Регистрация → `201`, повтор того же email → `409`.
- Регистрация с `"role":"admin"` создаёт `user`.
- Логин с неверным паролем → `401`, сообщение такое же, как при неверном email.
- `/api/auth/me` без токена → `401`, с токеном → `200`.
- В ответах нет `passwordHash`.

**Коммит:** `feat: authentication and role middleware`

---

## Этап 6. Genres и Directors

**Модель:** быстрая (после этапа 7 можно сверяться с Film как с образцом). **Файлы-источники:** `API.md`, `AUTH_RBAC.md`.

```text
Этап 6: CRUD для Genre и Director.

Прочитай разделы Genres и Directors в docs/API.md и матрицу прав в docs/AUTH_RBAC.md.

Реализуй (routes, controllers, services, validators) ровно те endpoint-ы,
что описаны в API.md:
- Genres: GET список, GET по id, POST, PATCH, DELETE.
- Directors: GET список, GET по id, POST, PATCH, DELETE,
  GET /api/directors/:id/films (режиссёр и его фильмы, связанный запрос include).

Права: чтение для всех (guest тоже), запись только admin
(requireAuth, затем requireRole('admin')).
Конфликты: дубль названия жанра → 409; удаление режиссёра, у которого есть
фильмы или сериалы → 409 с понятным сообщением.
Контроллеры тонкие, вся работа с Prisma только в services.
Для PATCH все поля необязательные, но пустое тело {} → 400.
Подключи маршруты в src/routes/index.js. Покажи curl-проверки с токеном админа,
токеном user и без токена.
```

**Готово, когда:** guest читает `200`; без токена POST → `401`; user POST → `403`; admin POST → `201`; дубль жанра → `409`; удаление режиссёра с фильмами → `409`.

**Коммит:** `feat: genres and directors CRUD`

---

## Этап 7. Films (основная сущность)

**Модель:** сильная. **Файлы-источники:** `API.md`, `SCHEMA.md`, `AUTH_RBAC.md`, `ERRORS_VALIDATION.md`.

```text
Этап 7: полный CRUD для Film — основной сущности курсовой.

Прочитай раздел Films в docs/API.md, docs/SCHEMA.md и docs/ERRORS_VALIDATION.md.

Реализуй endpoint-ы:
- GET /api/films (пагинация, фильтры search, genreId, directorId, year, yearFrom,
  yearTo, сортировка sortBy/order; список включает director и genres через select)
- GET /api/films/:id (include director, genres, плюс ratingStats { average, count }
  через prisma.rating.aggregate)
- POST /api/films, PATCH /api/films/:id, DELETE /api/films/:id (только admin)
- GET /api/films/:id/ratings (оценки фильма с пагинацией; автор только { id, name })

Детали:
- Связь жанров явная (FilmGenre). В запросах используй genreIds: number[];
  в ответах отдавай плоский массив genres: [{ id, name }] через mapper
  в src/utils/mappers.js.
- Перед созданием и обновлением проверь, что directorId и все genreIds существуют:
  иначе 400 с перечнем несуществующих id.
- PATCH с genreIds полностью заменяет набор жанров (deleteMany + create в одной
  операции Prisma). PATCH без genreIds жанры не трогает.
- Дубль (title, releaseYear) → 409.
- Несуществующий id → 404. Невалидный id (abc, -1, 0) → 400.
- Удаление фильма каскадно удаляет его оценки и связи с жанрами (так в SCHEMA.md).

Покажи curl-проверки всех endpoint-ов и всех кодов: 200, 201, 400, 401, 403, 404, 409.
```

**Готово, когда:** все пять CRUD-операций работают, фильтры и пагинация дают корректный `meta`, `GET /api/films/1` возвращает режиссёра, жанры и `ratingStats`.

**Коммит:** `feat: films CRUD with filters and relations`

---

## Этап 8. Series

**Модель:** быстрая. **Образец:** уже готовый код Film.

```text
Этап 8: CRUD для Series.

Возьми готовую реализацию Films как образец структуры и стиля и реализуй
раздел Series из docs/API.md тем же способом:
GET список (фильтры search, genreId, directorId, status, year, пагинация, сортировка),
GET по id (с director, genres, ratingStats), POST, PATCH, DELETE (admin),
GET /api/series/:id/ratings.

Отличия от Film берёшь ТОЛЬКО из API.md и SCHEMA.md (startYear, endYear,
seasonsCount, episodesCount, status). Правила проверки: endYear не меньше
startYear, если оба указаны; status только из enum SeriesStatus.
Дубль (title, startYear) → 409. Не копируй логику Film вслепую, сверяй поля.
```

**Готово, когда:** все endpoint-ы Series работают аналогично Film; `endYear < startYear` → `400`.

**Коммит:** `feat: series CRUD`

---

## Этап 9. Ratings

**Модель:** быстрая, но проверь права сильной. **Файлы-источники:** `API.md`, `AUTH_RBAC.md`.

```text
Этап 9: оценки (Rating).

Прочитай раздел Ratings в docs/API.md и правила владения в docs/AUTH_RBAC.md.

Реализуй:
- POST /api/ratings (user или admin): тело { score, comment?, filmId ИЛИ seriesId }.
  Ровно одно из filmId/seriesId, иначе 400. score — целое от 1 до 10.
  userId берётся ТОЛЬКО из req.user.id. Если клиент прислал userId, он игнорируется.
  Повторная оценка того же фильма/сериала тем же пользователем → 409.
  Несуществующий фильм/сериал → 404.
- GET /api/ratings/my: оценки текущего пользователя (пагинация, include film/series
  в краткой форме).
- PATCH /api/ratings/:id: менять score и comment может только владелец.
  Чужая оценка → 403 (даже для admin: правки чужих оценок запрещены).
- DELETE /api/ratings/:id: владелец или admin. Чужая оценка у обычного user → 403.

Покажи curl-сценарий: user A ставит оценку, user B пытается её изменить и удалить (403),
admin удаляет её (200), повторная оценка (409).
```

**Готово, когда:** сценарий из промпта проходит с ожидаемыми кодами; в базе `userId` оценки равен id из токена, даже если в теле отправлен чужой.

**Коммит:** `feat: ratings with ownership rules`

---

## Этап 10. Управление пользователями (admin)

**Модель:** быстрая. **Файлы-источники:** `API.md`, `AUTH_RBAC.md`.

```text
Этап 10: админские endpoint-ы пользователей.

Прочитай раздел Users в docs/API.md и docs/AUTH_RBAC.md. Реализуй (только admin):
- GET /api/users (пагинация, фильтр role, поиск по email/name)
- PATCH /api/users/:id/role (тело { role: "user" | "admin" })
- DELETE /api/users/:id

Правила: админ не может менять роль и удалять самого себя (403, code CANNOT_MODIFY_SELF).
Несуществующий id → 404. В ответах никогда нет passwordHash.
Удаление пользователя каскадно удаляет его оценки (см. SCHEMA.md).
```

**Готово, когда:** user получает `403` на `/api/users`; admin видит список без `passwordHash`; admin не может понизить сам себя.

**Коммит:** `feat: admin user management`

---

## Этап 11. Тестирование и отладка

**Модель:** сильная. **Файлы-источники:** `TESTING_DEFENSE.md`.

```text
Этап 11: тестирование.

Прочитай docs/TESTING_DEFENSE.md. Сделай:
1. Файл requests.http в корне (формат расширения REST Client для VS Code) со ВСЕМИ
   сценариями из таблицы тест-сценариев: переменные @baseUrl, @adminToken, @userToken;
   запросы сгруппированы по разделам.
2. Прогони каждый сценарий против запущенного сервера и заполни результат:
   создай файл docs/TEST_REPORT.md с таблицей «сценарий / ожидалось / получено / статус».
3. Каждое расхождение исправь в коде и перепроверь. Не меняй ожидаемые коды в таблице
   ради «зелёного» результата: если ожидание кажется неверным, спроси меня.
4. Отдельно проверь чек-лист безопасности из TESTING_DEFENSE.md
   (нет passwordHash в ответах, нет секретов в git, userId из токена).
```

**Готово, когда:** в `TEST_REPORT.md` все сценарии со статусом OK, `requests.http` запускается целиком.

**Коммит:** `test: manual scenarios and fixes`

---

## Этап 12. Документация и репозиторий

**Модель:** быстрая. **Файлы-источники:** `README.md`, `SCHEMA.md`, `API.md`, `SETUP_SEED.md`.

```text
Этап 12: финальная документация.

Создай корневой README.md проекта (НЕ путай с docs/README.md; тот остаётся как
внутренний файл с промптами). В нём по порядку:
1. Название и описание проекта, стек.
2. Требования: установка Node.js и PostgreSQL (по SETUP_SEED.md).
3. Установка: клонирование, npm install, создание БД, копирование .env.example
   в .env и описание каждой переменной.
4. Prisma: migrate, generate, seed.
5. Запуск: npm run dev и npm start.
6. ER-диаграмма: блок mermaid из docs/SCHEMA.md, с PK/FK и связями,
   плюс короткое описание сущностей.
7. Структура проекта.
8. Тестовые аккаунты (email и пароль из seed) и как получить JWT: curl регистрации
   и логина.
9. Как проверить права: примеры для guest (401 на защищённом), user (403 на
   админском), admin (успех).
10. Как протестировать CRUD Film пошагово.
11. Документация API: полная копия docs/API.md в виде раздела или ссылка на docs/API.md.

Проверь, что API-документация соответствует РЕАЛЬНОМУ коду (сверь маршруты с
src/routes), а не только с docs/API.md. Расхождения перечисли мне.
Проверь .gitignore (.env, node_modules), наличие .env.example, миграций и seed.
Выполни проверку: «чистая установка» по твоему README в новой папке должна работать.
Экспортируй ER-диаграмму как отдельный файл docs/er-diagram.md для пояснительной записки.
```

**Готово, когда:** по README с нуля поднимается проект на чистой машине; ER-диаграмма отображается на GitHub.

**Коммит:** `docs: readme, er diagram, api docs`

---

## Этап 13. Финальный аудит по ТЗ

**Модель:** сильная. **Файлы-источники:** `README.md` (Definition of Done), `TESTING_DEFENSE.md`.

```text
Этап 13: финальный аудит.

Пройди по чек-листу Definition of Done из docs/README.md (раздел 6) и по критериям
оценки (раздел 7). Для КАЖДОГО пункта выведи: выполнено / не выполнено / частично,
с указанием файла и строки, где это реализовано. Ничего не придумывай:
если не нашёл в коде, пиши «не найдено».

Дополнительно проверь:
- grep по проекту: нигде не возвращается passwordHash; нет console.log паролей и токенов;
- нет захардкоженных секретов и паролей вне .env.example и seed (из .env);
- в git не попали .env и node_modules (git ls-files);
- все импорты с расширением .js, нет require();
- контроллеры не обращаются к Prisma напрямую.

Выведи итоговую таблицу и список из максимум 10 найденных проблем по важности.
Исправления делай только после моего подтверждения.
```

**Готово, когда:** нет пунктов «не выполнено», все «частично» объяснены.

**Коммит:** `chore: final audit fixes`

---

## Если что-то пошло не так

| Проблема | Что делать |
|----------|------------|
| Агент начал делать следующий этап | Остановить, написать: «Откатись к этапу N, делай только его» |
| Агент придумал поле или endpoint | Попросить: «Покажи, в каком документе это указано. Если нигде, удали» |
| Код не работает после 2 попыток | Перейти на сильную модель, дать ей текст ошибки целиком и путь к файлу |
| Агент забыл правила | Заново вставить промпт этапа 0 |
| Контекст разросся | Начать новый чат: этап 0 + промпт текущего этапа |
