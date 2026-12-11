# SETUP_SEED.md — установка, окружение, команды, seed

## 1. Что нужно установить

| Что | Версия | Проверка |
|-----|--------|----------|
| Node.js | 20+ (лучше 22 LTS), с сайта nodejs.org | `node -v`, `npm -v` |
| PostgreSQL | 15+, с сайта postgresql.org | `psql --version` |
| Git | любая свежая | `git --version` |
| Редактор | Antigravity или VS Code | |
| (необязательно) REST Client | расширение для файла `requests.http` | |

### PostgreSQL
- **Windows:** установщик с postgresql.org. Запомни пароль пользователя `postgres`, порт по умолчанию 5432. pgAdmin идёт в комплекте.
- **Альтернатива без установки:** Docker (необязательное доп. задание). Файл `docker-compose.yml` с одним сервисом `postgres:16`, портом 5432, переменными `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB=movie_catalog`. Делать только если нужен Docker.

### Создание базы данных
Через терминал:
```text
psql -U postgres
CREATE DATABASE movie_catalog;
\q
```
Либо в pgAdmin: правой кнопкой по Databases → Create → Database → имя `movie_catalog`.

Prisma сама создаёт **таблицы** (миграцией), но базу `movie_catalog` нужно создать заранее (иногда `migrate dev` создаёт её сам, но не рассчитывай на это).

---

## 2. Файл `.env.example`

```text
# Server
PORT=3000
NODE_ENV=development

# Database (замени USER, PASSWORD, при необходимости host/port)
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/movie_catalog?schema=public"

# Auth
JWT_SECRET=replace_with_a_long_random_string_at_least_32_chars
JWT_EXPIRES_IN=1h
BCRYPT_SALT_ROUNDS=10

# Seed: первый администратор
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=ChangeMe_Admin123
ADMIN_NAME=Admin
```

В `.env.example` только заглушки. Реальный `.env` создаётся копированием и **не коммитится**.

Сгенерировать секрет:
```text
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
(в `-e` допустим `require`, это одноразовая команда, а не код проекта.)

### Переменные, проверяемые в `src/config/env.js`
| Переменная | Правило |
|-----------|---------|
| `PORT` | число, по умолчанию 3000 |
| `NODE_ENV` | `development`, `production` или `test`, по умолчанию `development` |
| `DATABASE_URL` | непустая строка |
| `JWT_SECRET` | минимум 32 символа |
| `JWT_EXPIRES_IN` | строка, по умолчанию `1h` |
| `BCRYPT_SALT_ROUNDS` | число 8–14, по умолчанию 10 |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | нужны только seed-скрипту; пароль минимум 8 символов |

---

## 3. `.gitignore`

```text
node_modules/
.env
.env.*
!.env.example
*.log
npm-debug.log*
.DS_Store
Thumbs.db
.vscode/
.idea/
dist/
coverage/
```

В git **должны** попадать: `prisma/migrations/`, `prisma/schema.prisma`, `prisma/seed.js`, `.env.example`, `package.json`, `package-lock.json`, `docs/`.

---

## 4. npm-скрипты

| Скрипт | Команда | Зачем |
|--------|---------|-------|
| `start` | `node src/server.js` | Запуск |
| `dev` | `node --watch src/server.js` | Запуск с перезагрузкой при правках |
| `db:migrate` | `prisma migrate dev` | Создать/применить миграции в разработке |
| `db:deploy` | `prisma migrate deploy` | Применить готовые миграции (чистая установка) |
| `db:generate` | `prisma generate` | Сгенерировать Prisma Client |
| `db:seed` | `prisma db seed` | Заполнить тестовыми данными |
| `db:reset` | `prisma migrate reset` | Снести БД, применить миграции и seed (только разработка!) |
| `db:studio` | `prisma studio` | Графический просмотр данных |

В `package.json` обязательно:
```text
"type": "module"
"prisma": { "seed": "node prisma/seed.js" }
```

---

## 5. Воспроизводимый запуск (то, что должно быть в README)

```text
git clone <URL репозитория>
cd movie-catalog-api
npm install
cp .env.example .env          # Windows: copy .env.example .env
# открыть .env и вписать реальный пароль PostgreSQL и свой JWT_SECRET
# создать базу movie_catalog (см. выше)
npx prisma migrate deploy     # или npm run db:migrate при разработке
npx prisma generate
npm run db:seed
npm run dev
```
Проверка: `GET http://localhost:3000/api/health` → `{"data":{"status":"ok"}}`.

После `npm install` Prisma Client обычно генерируется сам, но `npx prisma generate` не повредит.

---

## 6. Seed-данные

Скрипт `prisma/seed.js` идемпотентен: повторный запуск не плодит дубли (поиск по уникальным полям или `upsert`).

### Пользователи
| Email | Пароль | Роль | Источник |
|-------|--------|------|----------|
| из `ADMIN_EMAIL` | из `ADMIN_PASSWORD` | admin | `.env` |
| `user@example.com` | `User12345!` | user | в seed |
| `user2@example.com` | `User12345!` | user | в seed (нужен для проверки чужих оценок) |

Пароли тестовых пользователей публично указаны в README: это тестовые данные, не продуктивные.

### Жанры (8)
Drama, Sci-Fi, Crime, Thriller, Comedy, Animation, Fantasy, Action.

### Режиссёры (6)
| Имя | Страна | Год рождения |
|-----|--------|--------------|
| Christopher Nolan | UK | 1970 |
| Quentin Tarantino | USA | 1963 |
| Bong Joon-ho | South Korea | 1969 |
| Hayao Miyazaki | Japan | 1941 |
| Vince Gilligan | USA | 1967 |
| Johan Renck | Sweden | 1966 |

### Фильмы (6)
| Название | Год | Мин | Режиссёр | Жанры |
|----------|-----|-----|----------|-------|
| Inception | 2010 | 148 | Nolan | Sci-Fi, Action, Thriller |
| The Dark Knight | 2008 | 152 | Nolan | Action, Crime, Drama |
| Interstellar | 2014 | 169 | Nolan | Sci-Fi, Drama |
| Pulp Fiction | 1994 | 154 | Tarantino | Crime, Drama |
| Parasite | 2019 | 132 | Bong Joon-ho | Thriller, Drama, Comedy |
| Spirited Away | 2001 | 125 | Miyazaki | Animation, Fantasy |

### Сериалы (3)
| Название | Начало | Конец | Сезонов | Серий | Статус | Режиссёр | Жанры |
|----------|--------|-------|---------|-------|--------|----------|-------|
| Breaking Bad | 2008 | 2013 | 5 | 62 | ended | Vince Gilligan | Crime, Drama, Thriller |
| Chernobyl | 2019 | 2019 | 1 | 5 | ended | Johan Renck | Drama, Thriller |
| Better Call Saul | 2015 | 2022 | 6 | 63 | ended | Vince Gilligan | Crime, Drama |

Это тестовые данные для демонстрации. Описания (`description`) можно сделать короткими (1–2 предложения), `posterUrl` оставить пустым.

### Оценки (5–6 штук)
`user@example.com` оценивает Inception (9), Pulp Fiction (8), Breaking Bad (10). `user2@example.com` оценивает Inception (8), Parasite (9). Так у Inception две оценки, и `ratingStats.average` получается 8.5.

### Вывод в консоль
Сводка вида `Users: 3, Genres: 8, Directors: 6, Films: 6, Series: 3, Ratings: 5` и email тестовых аккаунтов. Пароли не печатать.

---

## 7. Типичные проблемы

| Симптом | Причина и решение |
|---------|-------------------|
| `P1001: Can't reach database server` | PostgreSQL не запущен или неверный host/port в `DATABASE_URL`. Запустить службу PostgreSQL |
| `P1000: Authentication failed` | Неверный пароль или пользователь в `DATABASE_URL`. Спецсимволы в пароле URL-кодировать (`@` → `%40`) |
| `P1003: Database does not exist` | Не создана база `movie_catalog` |
| `ERR_MODULE_NOT_FOUND` | Забыто `.js` в относительном импорте |
| `require is not defined in ES module scope` | Агент написал CommonJS, исправить на `import` |
| `Cannot find module '.prisma/client'` / `@prisma/client did not initialize yet` | Не выполнен `npx prisma generate` |
| `EADDRINUSE :::3000` | Порт занят. Изменить `PORT` или закрыть старый процесс |
| Сервер падает при старте с ошибкой про `JWT_SECRET` | Секрет короче 32 символов: так задумано |
| `Unique constraint failed` при seed | Seed написан не идемпотентно, переписать на `upsert` |
| Изменил `schema.prisma`, а колонок нет | Нужна новая миграция: `npx prisma migrate dev --name описание` |
| Сломалась БД при разработке | `npm run db:reset` (удалит все данные!) |

---

## 8. Чек-лист воспроизводимости

- [ ] Клон репозитория в новую папку → команды из раздела 5 → сервер работает
- [ ] Миграции лежат в git
- [ ] `.env.example` содержит все переменные, которые читает код
- [ ] Seed можно запускать повторно
- [ ] В git нет `.env` и `node_modules`
