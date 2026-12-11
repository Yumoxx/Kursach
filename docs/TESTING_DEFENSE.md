# TESTING_DEFENSE.md — тестирование и подготовка к защите

## 1. Как тестировать

Три способа, выбери любой (достаточно одного):

| Способ | Плюс | Как |
|--------|------|-----|
| **REST Client** (файл `requests.http`) | Всё в IDE, сценарии лежат в репозитории | Установить расширение REST Client, нажать «Send Request» над запросом |
| **curl** | Нет зависимостей | Команды из раздела 3 |
| **Postman / Insomnia** | Удобный интерфейс | Импортировать запросы вручную |

Перед тестом: PostgreSQL запущен, `npm run db:seed` выполнен, сервер работает на `http://localhost:3000`.

Тестовые аккаунты (из seed): `admin` (email и пароль из `.env`), `user@example.com` / `User12345!`, `user2@example.com` / `User12345!`.

Для curl в bash удобно сохранять токен в переменную:
```text
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login -H "Content-Type: application/json" -d '{"email":"user@example.com","password":"User12345!"}' | node -pe "JSON.parse(require('fs').readFileSync(0)).data.accessToken")
```
В Windows PowerShell проще использовать REST Client или Postman.

---

## 2. Таблица тест-сценариев

`A` = токен admin, `U` = токен user (`user@example.com`), `U2` = токен второго user, `-` = без токена.

### Служебное и общие ошибки
| № | Запрос | Токен | Ожидается |
|---|--------|-------|-----------|
| 1 | GET /api/health | - | 200 |
| 2 | GET /api/nope | - | 404 `ROUTE_NOT_FOUND` |
| 3 | POST /api/auth/login с битым JSON `{bad` | - | 400 `INVALID_JSON` |

### Аутентификация
| № | Запрос | Токен | Ожидается |
|---|--------|-------|-----------|
| 4 | POST /api/auth/register валидное тело | - | 201, `role: "user"`, нет `passwordHash` |
| 5 | Повтор шага 4 | - | 409 |
| 6 | POST /api/auth/register с `"role":"admin"` | - | 201, `role: "user"` |
| 7 | POST /api/auth/register пароль `123` | - | 400 |
| 8 | POST /api/auth/login верные данные | - | 200, есть `accessToken` |
| 9 | POST /api/auth/login неверный пароль | - | 401 `INVALID_CREDENTIALS` |
| 10 | POST /api/auth/login несуществующий email | - | 401, **то же сообщение**, что в шаге 9 |
| 11 | GET /api/auth/me | U | 200, данные user |
| 12 | GET /api/auth/me | - | 401 |
| 13 | GET /api/auth/me, токен с изменённой подписью (поменять последний символ) | - | 401 `INVALID_TOKEN` |

### Films: CRUD и связанные запросы (основа защиты)
| № | Запрос | Токен | Ожидается |
|---|--------|-------|-----------|
| 14 | GET /api/films | - | 200, `data` и `meta` |
| 15 | GET /api/films?search=incep | - | 200, найден Inception |
| 16 | GET /api/films?genreId=2&sortBy=releaseYear&order=asc | - | 200, отсортировано |
| 17 | GET /api/films?limit=500 | - | 400 |
| 18 | GET /api/films/1 | - | 200, есть `director`, `genres`, `ratingStats` |
| 19 | GET /api/films/999 | - | 404 |
| 20 | GET /api/films/abc | - | 400 |
| 21 | POST /api/films валидное тело | A | 201 |
| 22 | Повтор шага 21 | A | 409 |
| 23 | POST /api/films без `title` | A | 400, в `details` поле `title` |
| 24 | POST /api/films с `directorId: 9999` | A | 400 `INVALID_REFERENCE` |
| 25 | POST /api/films валидное тело | - | **401** |
| 26 | POST /api/films валидное тело | U | **403** |
| 27 | PATCH /api/films/{id из 21} `{"durationMin":181}` | A | 200 |
| 28 | PATCH /api/films/{id} `{}` | A | 400 `EMPTY_UPDATE` |
| 29 | PATCH /api/films/{id} `{"genreIds":[1]}` | A | 200, жанры заменены на один |
| 30 | PATCH /api/films/999 | A | 404 |
| 31 | GET /api/films/1/ratings | - | 200, у авторов только `id` и `name` |
| 32 | DELETE /api/films/{id из 21} | U | 403 |
| 33 | DELETE /api/films/{id из 21} | A | 200 |
| 34 | GET /api/films/{id из 21} | - | 404 |

### Genres, Directors, Series
| № | Запрос | Токен | Ожидается |
|---|--------|-------|-----------|
| 35 | GET /api/genres | - | 200 |
| 36 | POST /api/genres `{"name":"Documentary"}` | A | 201 |
| 37 | POST /api/genres `{"name":"Drama"}` (дубль) | A | 409 |
| 38 | POST /api/genres | U | 403 |
| 39 | GET /api/directors/1/films | - | 200, список фильмов режиссёра |
| 40 | DELETE /api/directors/1 (у него есть фильмы) | A | **409** `RESOURCE_IN_USE` |
| 41 | POST /api/directors `{"name":"Test Director"}`, затем DELETE его | A | 201, затем 200 |
| 42 | GET /api/series, GET /api/series/1 | - | 200 |
| 43 | POST /api/series с `endYear` меньше `startYear` | A | 400 |
| 44 | POST /api/series валидное тело, затем DELETE | A | 201, затем 200 |

### Ratings и владение
| № | Запрос | Токен | Ожидается |
|---|--------|-------|-----------|
| 45 | POST /api/ratings `{"filmId":6,"score":8}` | U | 201, `userId` = id из токена |
| 46 | POST /api/ratings `{"filmId":6,"score":8,"userId":999}` (другой фильм, который U ещё не оценивал) | U | 201, в БД `userId` **не 999**, а id пользователя U |
| 47 | Повтор шага 45 | U | 409 |
| 48 | POST /api/ratings с `filmId` и `seriesId` вместе | U | 400 |
| 49 | POST /api/ratings `{"filmId":1,"score":11}` | U | 400 |
| 50 | POST /api/ratings `{"filmId":999,"score":5}` | U | 404 |
| 51 | POST /api/ratings | - | 401 |
| 52 | GET /api/ratings/my | U | 200, только оценки U |
| 53 | PATCH /api/ratings/{id оценки U} `{"score":7}` | U | 200 |
| 54 | PATCH /api/ratings/{id оценки U} | U2 | **403** |
| 55 | DELETE /api/ratings/{id оценки U} | U2 | **403** |
| 56 | PATCH /api/ratings/{id оценки U} | A | **403** (админ не правит чужие) |
| 57 | DELETE /api/ratings/{id оценки U} | A | 200 (модерация) |

### Users (админ)
| № | Запрос | Токен | Ожидается |
|---|--------|-------|-----------|
| 58 | GET /api/users | - | 401 |
| 59 | GET /api/users | U | 403 |
| 60 | GET /api/users | A | 200, **нет `passwordHash`** ни у одного пользователя |
| 61 | PATCH /api/users/{id U2}/role `{"role":"admin"}` | A | 200 |
| 62 | PATCH /api/users/{id A}/role `{"role":"user"}` (на себя) | A | 403 `CANNOT_MODIFY_SELF` |
| 63 | DELETE /api/users/{id A} (на себя) | A | 403 |
| 64 | PATCH /api/users/{id}/role `{"role":"superuser"}` | A | 400 |
| 65 | DELETE /api/users/{id нового пользователя из шага 4} | A | 200, его оценки удалены |
| 66 | После шага 65 запрос GET /api/auth/me со **старым токеном удалённого пользователя** | токен удалённого | 401 |

Шаг 61 меняет роль в БД. После него U2 становится админом: либо восстанови БД (`npm run db:reset`), либо верни роль обратно, чтобы не путать дальнейшие проверки.

---

## 3. Примеры curl

```text
# регистрация
curl -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" -d "{\"email\":\"new@example.com\",\"name\":\"New\",\"password\":\"StrongPass123\"}"

# вход
curl -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"user@example.com\",\"password\":\"User12345!\"}"

# публичный список
curl http://localhost:3000/api/films

# защищённый запрос с токеном
curl -X POST http://localhost:3000/api/films -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d "{\"title\":\"Test\",\"releaseYear\":2020,\"durationMin\":100,\"directorId\":1}"
```
Кавычки в `-d` показаны для Windows cmd (экранирование `\"`). В bash используй одинарные кавычки вокруг JSON.

---

## 4. Чек-лист безопасности перед защитой

- [ ] В ответах `register`, `login`, `me`, `GET /api/users`, `/films/:id/ratings` нет `passwordHash` и лишнего email
- [ ] `git ls-files` не содержит `.env` и `node_modules`
- [ ] `git log -p` не содержит настоящих паролей и секретов (если случайно попали, сменить и очистить историю)
- [ ] `.env.example` содержит только заглушки
- [ ] Шаг 46 пройден: `userId` из тела не влияет на владельца
- [ ] Шаг 6 пройден: через регистрацию админ не создаётся
- [ ] Шаги 9 и 10 дают одинаковый ответ
- [ ] 500-е ошибки не показывают stack

---

## 5. Сценарий демонстрации на защите (п. 7.2 ТЗ)

Заранее: свежий `npm run db:reset`, сервер запущен, открыт `requests.http` или Postman. Время: 7–10 минут.

| Шаг | Что показать | Что сказать |
|-----|-------------|-------------|
| 1 | ER-диаграмма на GitHub | Сущности, FK, связи 1:N и N:M, почему отдельные таблицы FilmGenre и SeriesGenre |
| 2 | Структура проекта | routes → controllers → services → Prisma, middleware, где что лежит |
| 3 | `GET /api/films`, фильтры, `GET /api/films/1` | Связанная выборка `include`: режиссёр, жанры, статистика оценок |
| 4 | Регистрация нового пользователя, затем вход | Хеширование bcrypt, JWT, срок жизни. Показать, что в БД лежит хеш |
| 5 | Регистрация с `"role":"admin"` | Роль принудительно `user` |
| 6 | `POST /api/films` **без токена** | **401**: система не знает, кто ты |
| 7 | `POST /api/films` с токеном **user** | **403**: знает, но прав нет |
| 8 | `POST /api/films` с токеном **admin** | **201**, затем PATCH, затем DELETE: полный CRUD |
| 9 | Повтор создания того же фильма | **409** |
| 10 | Кривое тело (нет `title`) | **400** с перечнем полей |
| 11 | `GET /api/films/999` | **404** |
| 12 | Оценка: user ставит, user2 пытается изменить | Владение ресурсом, `userId` берётся из токена |
| 13 | Удаление режиссёра, у которого есть фильмы | 409, ограничение Restrict |
| 14 | Prisma Studio или pgAdmin | Таблицы, миграции, seed |
| 15 | README на GitHub | Воспроизводимый запуск |

Если что-то не работает на защите, не паниковать: показать код, объяснить логику, показать Prisma Studio и тесты из `TEST_REPORT.md`.

---

## 6. Вероятные вопросы и краткие ответы

| Вопрос | Ответ |
|--------|-------|
| Что такое REST API? | Архитектурный стиль: ресурсы доступны по URL, действия задаются HTTP-методами (GET, POST, PATCH, DELETE), обмен данными в JSON, сервер не хранит состояние клиента |
| Чем PATCH отличается от PUT? | PATCH обновляет часть полей, PUT заменяет ресурс целиком |
| Что такое ORM и зачем Prisma? | Слой между кодом и БД: запросы пишутся на JavaScript, схема описана в `schema.prisma`, миграции версионируют структуру, типобезопасный клиент |
| Что такое миграция? | Версионируемое изменение структуры БД (файлы SQL в `prisma/migrations`), позволяет воспроизвести БД на любой машине |
| Чем `include` отличается от `select`? | `include` добавляет связанные записи к полям модели, `select` выбирает только указанные поля. Через `select` скрыт `passwordHash` |
| Зачем таблицы FilmGenre и SeriesGenre? | Связь многие-ко-многим в реляционной БД реализуется связующей таблицей с составным PK из двух FK |
| Как хранится пароль? | Только хеш bcrypt с солью, обратно расшифровать нельзя; при входе сравнивается хеш |
| Что такое JWT, из чего состоит? | Подписанный токен: заголовок, payload (id пользователя, роль, срок), подпись. Сервер проверяет подпись секретом, состояние не хранит |
| Почему JWT нельзя считать секретным хранилищем? | Payload только закодирован (base64), а не зашифрован: пароли и секреты туда класть нельзя |
| Чем 401 отличается от 403? | 401: не аутентифицирован (не знаем, кто это). 403: аутентифицирован, но прав нет |
| Что значит 409? | Конфликт состояния: нарушена уникальность или есть зависимые записи |
| Что такое middleware? | Функция в цепочке обработки запроса (`req`, `res`, `next`): проверка токена, роли, валидация |
| Почему `userId` не берётся из тела запроса? | Клиент может подставить чужой id и действовать от его имени. Источник правды: проверенный JWT |
| Зачем слой services? | Бизнес-логика и доступ к БД отделены от HTTP, код проще менять и тестировать |
| Где централизованная обработка ошибок? | `errorHandler.js` последним middleware: все ошибки приводятся к единому формату и статусам |
| Зачем валидация, если есть ограничения в БД? | Чтобы вернуть понятную 400 до обращения к БД и не получать 500 на пользовательских ошибках |
| Что такое N+1? | Запрос списка плюс по запросу на каждую запись. `include` и `select` Prisma решают это одним запросом с JOIN-ами |
| Почему `.env` не в git? | В нём секреты и пароли. В репозитории только `.env.example` с заглушками |
| Как масштабировать или что улучшить? | Refresh token, rate limiting, Helmet, тесты (Jest, Supertest), Docker, CI |

---

## 7. Самооценка по критериям (100 баллов)

| Критерий | Баллы | Проверь |
|----------|-------|---------|
| Предметная область, ER | 10 | Диаграмма с PK/FK, связи, подписи, в README и записке |
| REST API, полный CRUD | 20 | Все 5 операций Film, правильные методы и статусы |
| Prisma, PostgreSQL, связанные запросы | 15 | Миграции, `include/select` в нескольких местах, Studio |
| Аутентификация | 15 | Регистрация, bcrypt, login, JWT, `me` |
| Авторизация | 10 | `requireAuth`, `requireRole`, 401 и 403, владение оценкой |
| Валидация, ошибки, статусы | 10 | 400, 401, 403, 404, 409, 500, единый формат |
| Архитектура и качество кода | 5 | Слои, нет Prisma в контроллерах, понятные имена |
| GitHub, README, воспроизводимость | 10 | Чистая установка по README работает, нет секретов |
| Демонстрация и ответы | 5 | Сценарий раздела 5, ответы раздела 6 |

---

## 8. Дополнительно (после основной части)

Автотесты (Jest или `node:test` + Supertest), Helmet, rate limiting на `/api/auth/login`, refresh token, Docker для PostgreSQL, GitHub Actions. Это дополнительные задания, они не заменяют обязательные требования.
