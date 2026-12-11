# ERRORS_VALIDATION.md — формат ошибок, коды, валидация

## 1. Формат ответов

### Успех
```json
{ "data": { "id": 1, "title": "Inception" } }
```

Список:
```json
{
  "data": [ { "id": 1, "title": "Inception" } ],
  "meta": { "page": 1, "limit": 10, "total": 8, "totalPages": 1 }
}
```

### Ошибка (всегда такой формат)
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "field": "releaseYear", "message": "Must be an integer between 1888 and 2031" }
    ]
  }
}
```
`details` присутствует только у ошибок валидации (и там, где нужно перечислить id). В остальных случаях поле можно опустить.

---

## 2. Таблица статусов и кодов

| HTTP | `code` | Когда |
|------|--------|-------|
| 200 | | Успешное чтение, обновление, удаление |
| 201 | | Успешное создание |
| 400 | `VALIDATION_ERROR` | Не прошла Zod-валидация body/query/params |
| 400 | `INVALID_JSON` | Тело запроса не парсится как JSON |
| 400 | `INVALID_REFERENCE` | Ссылка на несуществующий `directorId`, `genreIds` |
| 400 | `EMPTY_UPDATE` | PATCH без полей |
| 401 | `UNAUTHORIZED` | Нет токена, неверный формат заголовка, пользователь не найден |
| 401 | `INVALID_TOKEN` | Подпись токена неверна |
| 401 | `TOKEN_EXPIRED` | Срок токена истёк |
| 401 | `INVALID_CREDENTIALS` | Неверный email или пароль при логине |
| 403 | `FORBIDDEN` | Недостаточно прав или чужой ресурс |
| 403 | `CANNOT_MODIFY_SELF` | Админ меняет или удаляет сам себя |
| 404 | `NOT_FOUND` | Запись не найдена |
| 404 | `ROUTE_NOT_FOUND` | Такого URL не существует |
| 409 | `CONFLICT` | Нарушена уникальность (email, название жанра, дубль фильма, дубль оценки) |
| 409 | `RESOURCE_IN_USE` | Нельзя удалить: есть зависимые записи (режиссёр с фильмами) |
| 500 | `INTERNAL_ERROR` | Любая непредвиденная ошибка |

---

## 3. AppError

```text
class AppError extends Error
  поля: statusCode, code, message, details
  фабрики: AppError.badRequest(message, code = 'VALIDATION_ERROR', details)
           AppError.unauthorized(message, code = 'UNAUTHORIZED')
           AppError.forbidden(message, code = 'FORBIDDEN')
           AppError.notFound(message)
           AppError.conflict(message, code = 'CONFLICT')
```
Сервисы **бросают** `AppError`, они не формируют HTTP-ответы.

---

## 4. Центральный обработчик (`errorHandler`)

Порядок проверок, сверху вниз, первое совпадение выигрывает:

| № | Условие | Ответ |
|---|---------|-------|
| 1 | `err instanceof ZodError` | 400 `VALIDATION_ERROR`, `details` из `err.issues` (`field` = путь через точку, `message`) |
| 2 | `err.type === 'entity.parse.failed'` (битый JSON) | 400 `INVALID_JSON` |
| 3 | `err instanceof AppError` | Его `statusCode`, `code`, `message`, `details` |
| 4 | `err.name === 'TokenExpiredError'` | 401 `TOKEN_EXPIRED` |
| 5 | `err.name === 'JsonWebTokenError'` или `NotBeforeError` | 401 `INVALID_TOKEN` |
| 6 | Prisma `P2002` (unique constraint) | 409 `CONFLICT`, сообщение с названием поля из `err.meta.target`, например `A film with this title and year already exists` или общее `Resource already exists` |
| 7 | Prisma `P2025` (запись не найдена) | 404 `NOT_FOUND` |
| 8 | Prisma `P2003` (нарушение внешнего ключа) | 409 `RESOURCE_IN_USE`: `Resource is referenced by other records` |
| 9 | Всё остальное | 500 `INTERNAL_ERROR`, сообщение `Internal server error` |

Правила:
- Для 500: `console.error` с самой ошибкой в лог; **клиенту** не отдавать stack и тексты внутренних ошибок. В `development` разрешено добавлять `details: err.message`.
- Не логировать тело запроса (там пароли).
- Если заголовки уже отправлены (`res.headersSent`), вызвать `next(err)`.
- Prisma-ошибки определять по `err.code` (строка вида `P2002`) и `err.name === 'PrismaClientKnownRequestError'`; не импортировать внутренние типы, достаточно проверки полей.

Сервисы по возможности проверяют ссылки заранее и бросают понятные `AppError` (400 `INVALID_REFERENCE`), чтобы `P2003` на создании не возникал: он остаётся только для удаления с Restrict.

### notFound
Для любого запроса, не попавшего в маршруты: 404 `ROUTE_NOT_FOUND`, сообщение `Route <METHOD> <URL> not found`.

---

## 5. Middleware `validate`

```text
validate({ body?, query?, params? })  →  middleware:
  1. для каждой переданной схемы выполнить schema.parse(...) над req.body / req.query / req.params
  2. результат сложить в req.validated = { body, query, params }
  3. ошибка Zod → next(err) (обработает errorHandler)
```

**Express 5:** `req.query` нельзя переприсваивать, поэтому исходные `req.*` не меняем. Контроллеры и сервисы читают только `req.validated.*`.

Правила схем:
- Все `body`-схемы **обычные `z.object`**: неизвестные поля молча отбрасываются (поэтому `role` и `userId` из тела не пройдут дальше).
- Строки: `trim()` и проверка длины.
- Числа из query и params: `z.coerce.number().int()`.
- PATCH-схемы: все поля `optional()`, плюс проверка «хотя бы одно поле», иначе 400 `EMPTY_UPDATE`.
- Для `.refine` на объекте указывать `path`, чтобы `field` в `details` был осмысленным.

---

## 6. Общие схемы (`common.schema.js`)

| Схема | Правило |
|-------|---------|
| `idParamSchema` | `{ id: z.coerce.number().int().positive() }` |
| `paginationQuerySchema` | `page`: целое ≥ 1, по умолчанию 1; `limit`: целое 1…50, по умолчанию 10 |
| `sortOrder` | `asc` или `desc`, по умолчанию `desc` для дат и `asc` для названий (определяется в ресурсе) |

---

## 7. Схемы ресурсов (кратко, поля и границы из `SCHEMA.md`)

| Схема | Поля |
|-------|------|
| `registerSchema` | `email` (email, lower, trim), `name` (2–50), `password` (8–72) |
| `loginSchema` | `email`, `password` (непустой) |
| `createGenreSchema` / `updateGenreSchema` | `name` (2–40), `description?` (≤300) |
| `createDirectorSchema` / update | `name` (2–100), `country?`, `birthYear?` |
| `createFilmSchema` | `title`, `description?`, `releaseYear`, `durationMin`, `posterUrl?`, `directorId`, `genreIds?` (массив уникальных положительных целых, ≤10, по умолчанию `[]`) |
| `updateFilmSchema` | Те же поля, все `optional()` |
| `filmsQuerySchema` | `page`, `limit`, `search?`, `genreId?`, `directorId?`, `year?`, `yearFrom?`, `yearTo?`, `sortBy` (`title`, `releaseYear`, `createdAt`; по умолчанию `createdAt`), `order` |
| `createSeriesSchema` | `title`, `description?`, `startYear`, `endYear?`, `seasonsCount`, `episodesCount?`, `status?`, `posterUrl?`, `directorId`, `genreIds?`; `refine`: `endYear >= startYear` (path `endYear`) |
| `seriesQuerySchema` | `page`, `limit`, `search?`, `genreId?`, `directorId?`, `status?`, `year?`, `sortBy` (`title`, `startYear`, `createdAt`), `order` |
| `createRatingSchema` | `score` (1–10, целое), `comment?` (≤1000), `filmId?`, `seriesId?`; `refine`: ровно одно из `filmId`/`seriesId` |
| `updateRatingSchema` | `score?`, `comment?` (хотя бы одно) |
| `updateUserRoleSchema` | `role`: `user` или `admin` |
| `usersQuerySchema` | `page`, `limit`, `role?`, `search?` |

Для проверки существования `directorId`/`genreIds` Zod не используется (это работа сервиса и БД).

---

## 8. Примеры ответов

**400, валидация**
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "field": "title", "message": "Required" },
      { "field": "durationMin", "message": "Number must be less than or equal to 600" }
    ]
  }
}
```

**400, несуществующий режиссёр**
```json
{
  "error": {
    "code": "INVALID_REFERENCE",
    "message": "Referenced records not found",
    "details": [ { "field": "directorId", "message": "Director with id 99 does not exist" } ]
  }
}
```

**401**
```json
{ "error": { "code": "UNAUTHORIZED", "message": "Authentication required" } }
```

**403**
```json
{ "error": { "code": "FORBIDDEN", "message": "You do not have permission to perform this action" } }
```

**404**
```json
{ "error": { "code": "NOT_FOUND", "message": "Film with id 999 not found" } }
```

**409, дубль**
```json
{ "error": { "code": "CONFLICT", "message": "Genre with this name already exists" } }
```

**409, удаление режиссёра**
```json
{ "error": { "code": "RESOURCE_IN_USE", "message": "Director has films or series and cannot be deleted" } }
```

**500**
```json
{ "error": { "code": "INTERNAL_ERROR", "message": "Internal server error" } }
```

---

## 9. Чек-лист

- [ ] Нет `try/catch` в контроллерах ради отправки ошибки: Express 5 сам передаёт отклонённые промисы в errorHandler
- [ ] Каждая ошибка проходит через `errorHandler`
- [ ] Один и тот же формат ошибки на всех маршрутах, включая 404 по неизвестному URL
- [ ] Невалидный `:id` (`abc`, `0`, `-5`, `1.5`) → 400, а не 500 и не 404
- [ ] Пустое тело POST → 400
- [ ] В 500 нет stack
