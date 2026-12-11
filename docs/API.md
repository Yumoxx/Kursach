# API.md — спецификация и документация endpoint-ов

Это эталон. Агент реализует **ровно эти** endpoint-ы. На этапе 12 документ сверяется с реальным кодом и переносится в README.

**Base URL:** `http://localhost:3000/api`
**Формат:** JSON (`Content-Type: application/json`) для запросов с телом и для всех ответов.

---

## 0. Общие правила

### Заголовки
| Заголовок | Когда | Значение |
|-----------|-------|----------|
| `Content-Type` | запросы с телом (POST, PATCH) | `application/json` |
| `Authorization` | защищённые endpoint-ы | `Bearer <accessToken>` |

### Обозначения доступа
`guest` — без токена, `user` — любой вошедший, `admin` — только администратор.

### Ответы
- Один объект: `{ "data": {...} }`
- Список: `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`
- Удаление: `200` и `{ "data": { "id": 5, "deleted": true } }`
- Ошибка: `{ "error": { "code", "message", "details?" } }` (см. `ERRORS_VALIDATION.md`)

### Пагинация (во всех списках, кроме жанров)
`?page=1&limit=10` (`page` ≥ 1, `limit` 1–50, по умолчанию 1 и 10).

### Типичные ошибки (применимы ко всем endpoint-ам ниже, если не сказано иное)
| Код | Когда |
|-----|-------|
| 400 | Невалидное тело, query или `:id`, битый JSON |
| 401 | Нет, неверный или просроченный токен (защищённые маршруты) |
| 403 | Недостаточно прав |
| 404 | Запись не найдена |
| 500 | Внутренняя ошибка |

В описаниях endpoint-ов перечислены **только дополнительные или характерные** ошибки.

### Объекты

**Film (в списке):**
```json
{
  "id": 1, "title": "Inception", "description": "A thief who steals secrets through dreams.",
  "releaseYear": 2010, "durationMin": 148, "posterUrl": null,
  "director": { "id": 1, "name": "Christopher Nolan" },
  "genres": [ { "id": 2, "name": "Sci-Fi" }, { "id": 8, "name": "Action" } ],
  "createdAt": "2026-12-06T10:00:00.000Z", "updatedAt": "2026-12-06T10:00:00.000Z"
}
```

**Film (по id, после POST и PATCH)** = Film из списка плюс:
```json
"ratingStats": { "average": 8.5, "count": 2 }
```
`average` округляется до 2 знаков, `null`, если оценок нет.

**Series** аналогично Film, но вместо `releaseYear` и `durationMin`: `startYear`, `endYear` (может быть `null`), `seasonsCount`, `episodesCount` (может быть `null`), `status`.

---

## 1. Служебное

### GET /api/health
- **Назначение:** проверка, что сервер жив.
- **Доступ:** guest.
- **Параметры, тело:** нет.
- **200:**
```json
{ "data": { "status": "ok" } }
```

---

## 2. Auth

### POST /api/auth/register
- **Назначение:** регистрация нового пользователя. Роль всегда `user`.
- **Доступ:** guest.
- **Заголовки:** `Content-Type: application/json`.
- **Request Body:**
```json
{ "email": "newuser@example.com", "name": "New User", "password": "StrongPass123" }
```
Поле `role`, если пришло, игнорируется.
- **201:**
```json
{
  "data": {
    "id": 4, "email": "newuser@example.com", "name": "New User",
    "role": "user", "createdAt": "2026-12-06T10:00:00.000Z"
  }
}
```
- **Ошибки:** 400 (невалидные поля, например пароль короче 8), 409 (email уже занят).

### POST /api/auth/login
- **Назначение:** вход, выдача JWT.
- **Доступ:** guest.
- **Заголовки:** `Content-Type: application/json`.
- **Request Body:**
```json
{ "email": "user@example.com", "password": "User12345!" }
```
- **200:**
```json
{
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "tokenType": "Bearer",
    "expiresIn": "1h",
    "user": { "id": 2, "email": "user@example.com", "name": "Test User", "role": "user" }
  }
}
```
- **Ошибки:** 400 (нет email или пароля), 401 `INVALID_CREDENTIALS` (`Invalid email or password`, одинаково для неверного email и пароля).

### GET /api/auth/me
- **Назначение:** данные текущего пользователя по токену.
- **Доступ:** user, admin.
- **Заголовки:** `Authorization: Bearer <token>`.
- **200:**
```json
{ "data": { "id": 2, "email": "user@example.com", "name": "Test User", "role": "user", "createdAt": "2026-12-06T10:00:00.000Z" } }
```
- **Ошибки:** 401.

---

## 3. Films (основная сущность)

### GET /api/films
- **Назначение:** список фильмов с фильтрами, поиском, сортировкой и пагинацией.
- **Доступ:** guest.
- **Query-параметры (все необязательные):**

| Параметр | Тип | Описание |
|----------|-----|----------|
| `page`, `limit` | int | Пагинация |
| `search` | string | Подстрока в названии, без учёта регистра |
| `genreId` | int | Только фильмы этого жанра |
| `directorId` | int | Только фильмы этого режиссёра |
| `year` | int | Точный год выпуска |
| `yearFrom`, `yearTo` | int | Диапазон лет (включительно) |
| `sortBy` | `title` \| `releaseYear` \| `createdAt` | По умолчанию `createdAt` |
| `order` | `asc` \| `desc` | По умолчанию `desc` |

- **Пример:** `GET /api/films?genreId=2&yearFrom=2005&sortBy=releaseYear&order=asc&limit=5`
- **200:**
```json
{
  "data": [ { "id": 1, "title": "Inception", "releaseYear": 2010, "durationMin": 148,
              "director": { "id": 1, "name": "Christopher Nolan" },
              "genres": [ { "id": 2, "name": "Sci-Fi" } ] } ],
  "meta": { "page": 1, "limit": 5, "total": 1, "totalPages": 1 }
}
```
(в реальном ответе все поля Film из раздела «Объекты»)
- **Ошибки:** 400 (например `limit=500`, `sortBy=abc`).

### GET /api/films/:id
- **Назначение:** один фильм со связанными данными (связанный запрос `include`).
- **Доступ:** guest.
- **Параметры:** `id` — положительное целое.
- **200:**
```json
{
  "data": {
    "id": 1, "title": "Inception", "description": "A thief who steals secrets through dreams.",
    "releaseYear": 2010, "durationMin": 148, "posterUrl": null,
    "director": { "id": 1, "name": "Christopher Nolan" },
    "genres": [ { "id": 2, "name": "Sci-Fi" }, { "id": 8, "name": "Action" } ],
    "ratingStats": { "average": 8.5, "count": 2 },
    "createdAt": "2026-12-06T10:00:00.000Z", "updatedAt": "2026-12-06T10:00:00.000Z"
  }
}
```
- **Ошибки:** 400 (`id=abc`), 404 (`Film with id 999 not found`).

### POST /api/films
- **Назначение:** создать фильм.
- **Доступ:** admin.
- **Заголовки:** `Authorization: Bearer <token>`, `Content-Type: application/json`.
- **Request Body:**
```json
{
  "title": "Oppenheimer",
  "description": "The story of J. Robert Oppenheimer.",
  "releaseYear": 2023,
  "durationMin": 180,
  "posterUrl": "https://example.com/oppenheimer.jpg",
  "directorId": 1,
  "genreIds": [1, 3]
}
```
Обязательные: `title`, `releaseYear`, `durationMin`, `directorId`. Остальные необязательные.
- **201:** объект Film по id (с `ratingStats: { "average": null, "count": 0 }`).
- **Ошибки:** 400 (валидация), 400 `INVALID_REFERENCE` (нет такого режиссёра или жанра), 401, 403, 409 (фильм с таким `title` и `releaseYear` уже есть).

### PATCH /api/films/:id
- **Назначение:** частичное обновление фильма.
- **Доступ:** admin.
- **Заголовки:** как у POST.
- **Request Body** (любые поля из POST, хотя бы одно):
```json
{ "durationMin": 181, "genreIds": [1, 3, 4] }
```
`genreIds`, если передан, **полностью заменяет** набор жанров. Если не передан, жанры не меняются.
- **200:** объект Film по id.
- **Ошибки:** 400 (в том числе пустое тело `EMPTY_UPDATE`, `INVALID_REFERENCE`), 401, 403, 404, 409.

### DELETE /api/films/:id
- **Назначение:** удалить фильм. Каскадно удаляются его оценки и связи с жанрами.
- **Доступ:** admin.
- **Заголовки:** `Authorization`.
- **200:**
```json
{ "data": { "id": 7, "deleted": true } }
```
- **Ошибки:** 401, 403, 404.

### GET /api/films/:id/ratings
- **Назначение:** оценки фильма с именами авторов (связанная выборка `include/select`).
- **Доступ:** guest.
- **Query:** `page`, `limit`.
- **200:**
```json
{
  "data": [
    { "id": 1, "score": 9, "comment": "Mind-bending", "createdAt": "2026-12-06T10:00:00.000Z",
      "user": { "id": 2, "name": "Test User" } }
  ],
  "meta": { "page": 1, "limit": 10, "total": 2, "totalPages": 1 }
}
```
Email и `passwordHash` автора не возвращаются никогда.
- **Ошибки:** 404 (фильм не найден).

---

## 4. Series

Объект Series: `id, title, description, startYear, endYear, seasonsCount, episodesCount, status, posterUrl, director {id, name}, genres [{id, name}], createdAt, updatedAt` (по id и после POST/PATCH дополнительно `ratingStats`).

### GET /api/series
- **Доступ:** guest.
- **Query:** `page`, `limit`, `search`, `genreId`, `directorId`, `status` (`ongoing` | `ended` | `cancelled`), `year` (сериал шёл в этом году: `startYear ≤ year` и (`endYear` ≥ `year` или `endYear` пуст)), `sortBy` (`title` | `startYear` | `createdAt`), `order`.
- **200:** `{ "data": [Series...], "meta": {...} }`
- **Ошибки:** 400.

### GET /api/series/:id
- **Доступ:** guest.
- **200:**
```json
{
  "data": {
    "id": 1, "title": "Breaking Bad", "description": "A chemistry teacher turns to crime.",
    "startYear": 2008, "endYear": 2013, "seasonsCount": 5, "episodesCount": 62, "status": "ended",
    "posterUrl": null,
    "director": { "id": 5, "name": "Vince Gilligan" },
    "genres": [ { "id": 3, "name": "Crime" }, { "id": 1, "name": "Drama" } ],
    "ratingStats": { "average": 10, "count": 1 },
    "createdAt": "2026-12-06T10:00:00.000Z", "updatedAt": "2026-12-06T10:00:00.000Z"
  }
}
```
- **Ошибки:** 400, 404.

### POST /api/series
- **Доступ:** admin.
- **Request Body:**
```json
{
  "title": "The Wire", "description": "Crime in Baltimore.",
  "startYear": 2002, "endYear": 2008, "seasonsCount": 5, "episodesCount": 60,
  "status": "ended", "directorId": 5, "genreIds": [1, 3]
}
```
Обязательные: `title`, `startYear`, `seasonsCount`, `directorId`.
- **201:** объект Series по id.
- **Ошибки:** 400 (в том числе `endYear < startYear`, `INVALID_REFERENCE`), 401, 403, 409 (дубль `title` + `startYear`).

### PATCH /api/series/:id
- **Доступ:** admin.
- **Request Body:** любые поля из POST, хотя бы одно. `genreIds` заменяет набор целиком.
- **200:** объект Series по id.
- **Ошибки:** 400, 401, 403, 404, 409.

### DELETE /api/series/:id
- **Доступ:** admin.
- **200:** `{ "data": { "id": 3, "deleted": true } }`
- **Ошибки:** 401, 403, 404.

### GET /api/series/:id/ratings
- **Доступ:** guest. Формат как у `GET /api/films/:id/ratings`.
- **Ошибки:** 404.

---

## 5. Genres

Объект: `{ "id": 1, "name": "Drama", "description": null, "createdAt": "..." }`

### GET /api/genres
- **Назначение:** все жанры (без пагинации, отсортированы по названию).
- **Доступ:** guest.
- **200:** `{ "data": [ Genre... ] }`

### GET /api/genres/:id
- **Доступ:** guest.
- **200:** `{ "data": Genre }`
- **Ошибки:** 400, 404.

### POST /api/genres
- **Доступ:** admin.
- **Request Body:**
```json
{ "name": "Documentary", "description": "Non-fiction films" }
```
- **201:** `{ "data": Genre }`
- **Ошибки:** 400, 401, 403, 409 (жанр с таким названием уже есть).

### PATCH /api/genres/:id
- **Доступ:** admin.
- **Request Body:** `{ "description": "New description" }` (поля `name`, `description`, хотя бы одно).
- **200:** `{ "data": Genre }`
- **Ошибки:** 400, 401, 403, 404, 409.

### DELETE /api/genres/:id
- **Назначение:** удалить жанр. Связи фильмов и сериалов с этим жанром удаляются, сами фильмы остаются.
- **Доступ:** admin.
- **200:** `{ "data": { "id": 9, "deleted": true } }`
- **Ошибки:** 401, 403, 404.

---

## 6. Directors

Объект: `{ "id": 1, "name": "Christopher Nolan", "country": "UK", "birthYear": 1970, "createdAt": "...", "updatedAt": "..." }`

### GET /api/directors
- **Доступ:** guest.
- **Query:** `page`, `limit`, `search` (по имени).
- **200:** `{ "data": [ Director... ], "meta": {...} }`

### GET /api/directors/:id
- **Доступ:** guest.
- **200:** `{ "data": { ...Director, "filmsCount": 3, "seriesCount": 0 } }`
- **Ошибки:** 400, 404.

### GET /api/directors/:id/films
- **Назначение:** режиссёр со списком его фильмов (связанный запрос `include`).
- **Доступ:** guest.
- **200:**
```json
{
  "data": {
    "id": 1, "name": "Christopher Nolan", "country": "UK", "birthYear": 1970,
    "films": [
      { "id": 1, "title": "Inception", "releaseYear": 2010, "durationMin": 148 },
      { "id": 2, "title": "The Dark Knight", "releaseYear": 2008, "durationMin": 152 }
    ]
  }
}
```
- **Ошибки:** 400, 404.

### POST /api/directors
- **Доступ:** admin.
- **Request Body:**
```json
{ "name": "Denis Villeneuve", "country": "Canada", "birthYear": 1967 }
```
Обязательное: `name`.
- **201:** `{ "data": Director }`
- **Ошибки:** 400, 401, 403.

### PATCH /api/directors/:id
- **Доступ:** admin.
- **Request Body:** `name`, `country`, `birthYear`, хотя бы одно поле.
- **200:** `{ "data": Director }`
- **Ошибки:** 400, 401, 403, 404.

### DELETE /api/directors/:id
- **Доступ:** admin.
- **200:** `{ "data": { "id": 7, "deleted": true } }`
- **Ошибки:** 401, 403, 404, **409** `RESOURCE_IN_USE` (у режиссёра есть фильмы или сериалы).

---

## 7. Ratings

### POST /api/ratings
- **Назначение:** поставить оценку фильму или сериалу. Автор = текущий пользователь из токена.
- **Доступ:** user, admin.
- **Заголовки:** `Authorization`, `Content-Type`.
- **Request Body** (ровно одно из `filmId` / `seriesId`):
```json
{ "filmId": 1, "score": 9, "comment": "Great movie" }
```
`userId` в теле не принимается и игнорируется.
- **201:**
```json
{
  "data": {
    "id": 6, "score": 9, "comment": "Great movie",
    "userId": 2, "filmId": 1, "seriesId": null,
    "createdAt": "2026-12-06T10:00:00.000Z", "updatedAt": "2026-12-06T10:00:00.000Z"
  }
}
```
- **Ошибки:** 400 (оба id сразу, ни одного, `score` вне 1–10), 401, 404 (фильм или сериал не найден), 409 (пользователь уже оценил этот объект).

### GET /api/ratings/my
- **Назначение:** оценки текущего пользователя.
- **Доступ:** user, admin.
- **Query:** `page`, `limit`.
- **200:**
```json
{
  "data": [
    { "id": 6, "score": 9, "comment": "Great movie", "createdAt": "2026-12-06T10:00:00.000Z",
      "updatedAt": "2026-12-06T10:00:00.000Z",
      "film": { "id": 1, "title": "Inception" }, "series": null }
  ],
  "meta": { "page": 1, "limit": 10, "total": 3, "totalPages": 1 }
}
```
- **Ошибки:** 401.

### PATCH /api/ratings/:id
- **Назначение:** изменить свою оценку.
- **Доступ:** владелец оценки (user или admin).
- **Request Body:** `{ "score": 7, "comment": "Rewatched, a bit overrated" }` (хотя бы одно поле).
- **200:** объект Rating, как у POST.
- **Ошибки:** 400, 401, **403** (чужая оценка, в том числе для админа), 404.

### DELETE /api/ratings/:id
- **Назначение:** удалить оценку. Своё может удалить владелец, любую может удалить admin.
- **Доступ:** владелец или admin.
- **200:** `{ "data": { "id": 6, "deleted": true } }`
- **Ошибки:** 401, 403 (чужая оценка у обычного user), 404.

---

## 8. Users (только admin)

Объект: `{ "id": 2, "email": "user@example.com", "name": "Test User", "role": "user", "createdAt": "..." }`. **Без `passwordHash`.**

### GET /api/users
- **Доступ:** admin.
- **Query:** `page`, `limit`, `role` (`user` | `admin`), `search` (по email или имени).
- **200:** `{ "data": [ User... ], "meta": {...} }`
- **Ошибки:** 401, 403.

### PATCH /api/users/:id/role
- **Назначение:** сменить роль пользователя.
- **Доступ:** admin.
- **Request Body:**
```json
{ "role": "admin" }
```
- **200:** `{ "data": User }`
- **Ошибки:** 400 (роль не из `user`/`admin`), 401, 403 (`CANNOT_MODIFY_SELF` или нет прав), 404.

### DELETE /api/users/:id
- **Назначение:** удалить пользователя (его оценки удаляются каскадом).
- **Доступ:** admin.
- **200:** `{ "data": { "id": 4, "deleted": true } }`
- **Ошибки:** 401, 403 (`CANNOT_MODIFY_SELF` или нет прав), 404.

---

## 9. Сводная таблица endpoint-ов

| № | Метод | URL | Доступ | Успех |
|---|-------|-----|--------|-------|
| 1 | GET | /api/health | guest | 200 |
| 2 | POST | /api/auth/register | guest | 201 |
| 3 | POST | /api/auth/login | guest | 200 |
| 4 | GET | /api/auth/me | user, admin | 200 |
| 5 | GET | /api/films | guest | 200 |
| 6 | GET | /api/films/:id | guest | 200 |
| 7 | POST | /api/films | admin | 201 |
| 8 | PATCH | /api/films/:id | admin | 200 |
| 9 | DELETE | /api/films/:id | admin | 200 |
| 10 | GET | /api/films/:id/ratings | guest | 200 |
| 11 | GET | /api/series | guest | 200 |
| 12 | GET | /api/series/:id | guest | 200 |
| 13 | POST | /api/series | admin | 201 |
| 14 | PATCH | /api/series/:id | admin | 200 |
| 15 | DELETE | /api/series/:id | admin | 200 |
| 16 | GET | /api/series/:id/ratings | guest | 200 |
| 17 | GET | /api/genres | guest | 200 |
| 18 | GET | /api/genres/:id | guest | 200 |
| 19 | POST | /api/genres | admin | 201 |
| 20 | PATCH | /api/genres/:id | admin | 200 |
| 21 | DELETE | /api/genres/:id | admin | 200 |
| 22 | GET | /api/directors | guest | 200 |
| 23 | GET | /api/directors/:id | guest | 200 |
| 24 | GET | /api/directors/:id/films | guest | 200 |
| 25 | POST | /api/directors | admin | 201 |
| 26 | PATCH | /api/directors/:id | admin | 200 |
| 27 | DELETE | /api/directors/:id | admin | 200 |
| 28 | POST | /api/ratings | user, admin | 201 |
| 29 | GET | /api/ratings/my | user, admin | 200 |
| 30 | PATCH | /api/ratings/:id | владелец | 200 |
| 31 | DELETE | /api/ratings/:id | владелец, admin | 200 |
| 32 | GET | /api/users | admin | 200 |
| 33 | PATCH | /api/users/:id/role | admin | 200 |
| 34 | DELETE | /api/users/:id | admin | 200 |

Всего 34 endpoint-а. Порядок маршрутов важен: в роутерах `GET /ratings/my` объявляется **до** `/:id`-маршрутов, иначе `my` будет принят за id.
