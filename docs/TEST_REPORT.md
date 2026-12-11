# TEST_REPORT.md — отчёт о тестировании API

**Дата прогона:** 2026-12-09
**Окружение:** `http://localhost:3000/api` (Node.js v24.21.0, PostgreSQL 16, база `movie_catalog` с seed-данными)
**Итог:** 66 / 66 сценариев пройдено (`OK`), расхождений не выявлено.

---

## 1. Результаты тест-сценариев (`TESTING_DEFENSE.md`)

### Служебное и общие ошибки
| № | Сценарий | Ожидалось | Получено | Статус |
|---|----------|-----------|----------|--------|
| 1 | `GET /api/health` | 200 | `200` (`{"data":{"status":"ok"}}`) | OK |
| 2 | `GET /api/nope` | 404 `ROUTE_NOT_FOUND` | `404 ROUTE_NOT_FOUND` | OK |
| 3 | `POST /api/auth/login` с битым JSON `{bad` | 400 `INVALID_JSON` | `400 INVALID_JSON` | OK |

### Аутентификация
| № | Сценарий | Ожидалось | Получено | Статус |
|---|----------|-----------|----------|--------|
| 4 | `POST /api/auth/register` валидное тело | 201, `role: "user"`, нет `passwordHash` | `201` (`role: "user"`, без `passwordHash`) | OK |
| 5 | Повтор шага 4 | 409 | `409 CONFLICT` | OK |
| 6 | `POST /api/auth/register` с `"role":"admin"` | 201, `role: "user"` | `201` (`role: "user"`) | OK |
| 7 | `POST /api/auth/register` пароль `123` | 400 | `400 VALIDATION_ERROR` | OK |
| 8 | `POST /api/auth/login` верные данные | 200, есть `accessToken` | `200` (есть `accessToken`, без `passwordHash`) | OK |
| 9 | `POST /api/auth/login` неверный пароль | 401 `INVALID_CREDENTIALS` | `401 INVALID_CREDENTIALS` | OK |
| 10 | `POST /api/auth/login` несуществующий email | 401, то же сообщение, что в шаге 9 | `401 INVALID_CREDENTIALS` (идентичное сообщение) | OK |
| 11 | `GET /api/auth/me` (U) | 200, данные user | `200` (`user@example.com`, без `passwordHash`) | OK |
| 12 | `GET /api/auth/me` (-) | 401 | `401 UNAUTHORIZED` | OK |
| 13 | `GET /api/auth/me`, токен с изменённой подписью | 401 `INVALID_TOKEN` | `401 INVALID_TOKEN` | OK |

### Films: CRUD и связанные запросы
| № | Сценарий | Ожидалось | Получено | Статус |
|---|----------|-----------|----------|--------|
| 14 | `GET /api/films` | 200, `data` и `meta` | `200` (`data` + `meta`) | OK |
| 15 | `GET /api/films?search=incep` | 200, найден Inception | `200` (найден Inception) | OK |
| 16 | `GET /api/films?genreId=2&sortBy=releaseYear&order=asc` | 200, отсортировано | `200` (отсортировано по `releaseYear asc`) | OK |
| 17 | `GET /api/films?limit=500` | 400 | `400 VALIDATION_ERROR` | OK |
| 18 | `GET /api/films/1` | 200, `director`, `genres`, `ratingStats` | `200` (есть `director`, `genres`, `ratingStats`) | OK |
| 19 | `GET /api/films/999` | 404 | `404 NOT_FOUND` | OK |
| 20 | `GET /api/films/abc` | 400 | `400 VALIDATION_ERROR` | OK |
| 21 | `POST /api/films` валидное тело (A) | 201 | `201` | OK |
| 22 | Повтор шага 21 (A) | 409 | `409 CONFLICT` | OK |
| 23 | `POST /api/films` без `title` (A) | 400, в `details` поле `title` | `400 VALIDATION_ERROR` (`details` содержит `title`) | OK |
| 24 | `POST /api/films` с `directorId: 9999` (A) | 400 `INVALID_REFERENCE` | `400 INVALID_REFERENCE` | OK |
| 25 | `POST /api/films` валидное тело (-) | 401 | `401 UNAUTHORIZED` | OK |
| 26 | `POST /api/films` валидное тело (U) | 403 | `403 FORBIDDEN` | OK |
| 27 | `PATCH /api/films/{id}` `{"durationMin":181}` (A) | 200 | `200` (`durationMin: 181`) | OK |
| 28 | `PATCH /api/films/{id}` `{}` (A) | 400 `EMPTY_UPDATE` | `400 EMPTY_UPDATE` | OK |
| 29 | `PATCH /api/films/{id}` `{"genreIds":[1]}` (A) | 200, жанры заменены на один | `200` (остался 1 жанр `id=1`) | OK |
| 30 | `PATCH /api/films/999` (A) | 404 | `404 NOT_FOUND` | OK |
| 31 | `GET /api/films/1/ratings` | 200, у авторов только `id` и `name` | `200` (у авторов только `id`, `name`) | OK |
| 32 | `DELETE /api/films/{id}` (U) | 403 | `403 FORBIDDEN` | OK |
| 33 | `DELETE /api/films/{id}` (A) | 200 | `200` (`deleted: true`) | OK |
| 34 | `GET /api/films/{id}` после удаления | 404 | `404 NOT_FOUND` | OK |

### Genres, Directors, Series
| № | Сценарий | Ожидалось | Получено | Статус |
|---|----------|-----------|----------|--------|
| 35 | `GET /api/genres` | 200 | `200` | OK |
| 36 | `POST /api/genres` `{"name":"Documentary"}` (A) | 201 | `201` | OK |
| 37 | `POST /api/genres` `{"name":"Drama"}` дубль (A) | 409 | `409 CONFLICT` | OK |
| 38 | `POST /api/genres` (U) | 403 | `403 FORBIDDEN` | OK |
| 39 | `GET /api/directors/1/films` | 200, список фильмов режиссёра | `200` (список фильмов присутствует) | OK |
| 40 | `DELETE /api/directors/1` с фильмами (A) | 409 `RESOURCE_IN_USE` | `409 RESOURCE_IN_USE` | OK |
| 41 | `POST /api/directors` `{"name":"Test Director"}`, затем `DELETE` (A) | 201, затем 200 | `201`, затем `200` | OK |
| 42 | `GET /api/series`, `GET /api/series/1` | 200 | `200` (оба запроса `200`) | OK |
| 43 | `POST /api/series` с `endYear < startYear` (A) | 400 | `400 VALIDATION_ERROR` | OK |
| 44 | `POST /api/series` валидное тело, затем `DELETE` (A) | 201, затем 200 | `201`, затем `200` | OK |

### Ratings и владение
| № | Сценарий | Ожидалось | Получено | Статус |
|---|----------|-----------|----------|--------|
| 45 | `POST /api/ratings` `{"filmId":6,"score":8}` (U) | 201, `userId` = id из токена | `201` (`userId` = 2) | OK |
| 46 | `POST /api/ratings` `{"filmId":2,"score":8,"userId":999}` (U) | 201, `userId` = id U (не 999) | `201` (`userId` = 2) | OK |
| 47 | Повтор шага 45 (U) | 409 | `409 CONFLICT` | OK |
| 48 | `POST /api/ratings` `filmId` и `seriesId` вместе (U) | 400 | `400 VALIDATION_ERROR` | OK |
| 49 | `POST /api/ratings` `{"filmId":1,"score":11}` (U) | 400 | `400 VALIDATION_ERROR` | OK |
| 50 | `POST /api/ratings` `{"filmId":999,"score":5}` (U) | 404 | `404 NOT_FOUND` | OK |
| 51 | `POST /api/ratings` (-) | 401 | `401 UNAUTHORIZED` | OK |
| 52 | `GET /api/ratings/my` (U) | 200, только оценки U | `200` | OK |
| 53 | `PATCH /api/ratings/{id}` `{"score":7}` (U) | 200 | `200` (`score: 7`) | OK |
| 54 | `PATCH /api/ratings/{id}` (U2) | 403 | `403 FORBIDDEN` | OK |
| 55 | `DELETE /api/ratings/{id}` (U2) | 403 | `403 FORBIDDEN` | OK |
| 56 | `PATCH /api/ratings/{id}` (A чужую) | 403 | `403 FORBIDDEN` | OK |
| 57 | `DELETE /api/ratings/{id}` (A модерация) | 200 | `200` (`deleted: true`) | OK |

### Users (админ)
| № | Сценарий | Ожидалось | Получено | Статус |
|---|----------|-----------|----------|--------|
| 58 | `GET /api/users` (-) | 401 | `401 UNAUTHORIZED` | OK |
| 59 | `GET /api/users` (U) | 403 | `403 FORBIDDEN` | OK |
| 60 | `GET /api/users` (A) | 200, нет `passwordHash` | `200` (без `passwordHash`) | OK |
| 61 | `PATCH /api/users/{id U2}/role` `{"role":"admin"}` (A) | 200 | `200` (`role: "admin"`, затем возвращено в `"user"`) | OK |
| 62 | `PATCH /api/users/{id A}/role` `{"role":"user"}` на себя (A) | 403 `CANNOT_MODIFY_SELF` | `403 CANNOT_MODIFY_SELF` | OK |
| 63 | `DELETE /api/users/{id A}` на себя (A) | 403 | `403 CANNOT_MODIFY_SELF` | OK |
| 64 | `PATCH /api/users/{id}/role` `{"role":"superuser"}` (A) | 400 | `400 VALIDATION_ERROR` | OK |
| 65 | `DELETE /api/users/{id из шага 4}` (A) | 200, оценки удалены | `200` (`deleted: true`) | OK |
| 66 | `GET /api/auth/me` со старым токеном удалённого пользователя | 401 | `401 UNAUTHORIZED` | OK |

---

## 2. Проверка чек-листа безопасности

- [x] В ответах `register`, `login`, `me`, `GET /api/users`, `GET /api/films/:id/ratings` нет `passwordHash` и лишних `email` (проверено автотестом и поиском по `src/`).
- [x] `.env` и `node_modules/` отсутствуют в индексе git (`git status -s` и `.gitignore` исключают оба).
- [x] Коммиты в истории git ещё не создавались (`git log` пуст), секреты не закоммичены.
- [x] `.env.example` содержит только заглушки (`YOUR_PASSWORD`, `replace_with_a_long_random_string_at_least_32_chars`, тестовые значения seed).
- [x] Шаг 46 пройден: `userId: 999` в теле игнорируется, в БД сохраняется `userId` из JWT.
- [x] Шаг 6 пройден: при регистрации с `"role":"admin"` создаётся пользователь с `role: "user"`.
- [x] Шаги 9 и 10 возвращают одинаковый ответ (`401 INVALID_CREDENTIALS`, `Invalid email or password`).
- [x] Ответы `500 INTERNAL_ERROR` в `errorHandler.js` не включают `stack` (проверено прямым вызовом `errorHandler`).
