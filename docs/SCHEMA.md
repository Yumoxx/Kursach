# SCHEMA.md — база данных, Prisma-схема, ER-диаграмма

## 1. Сущности

| Сущность | Назначение |
|----------|-----------|
| `User` | Пользователь системы (роль `user` или `admin`) |
| `Director` | Режиссёр (создатель фильма или сериала) |
| `Genre` | Жанр |
| `Film` | Фильм (основная сущность для полного CRUD) |
| `Series` | Сериал |
| `FilmGenre` | Связующая таблица Film ↔ Genre (многие-ко-многим) |
| `SeriesGenre` | Связующая таблица Series ↔ Genre |
| `Rating` | Оценка фильма или сериала пользователем |

Внешние ключи есть между многими таблицами, поэтому требование «минимум две сущности связаны FK» (п. 2.3 ТЗ) выполнено с запасом.

---

## 2. Связи

| Связь | Тип | Реализация | onDelete |
|-------|-----|-----------|----------|
| Director → Film | 1 : N | `Film.directorId` (обязательный) | **Restrict** (нельзя удалить режиссёра с фильмами → 409) |
| Director → Series | 1 : N | `Series.directorId` (обязательный) | **Restrict** |
| Film ↔ Genre | N : M | `FilmGenre(filmId, genreId)`, составной PK | Cascade с обеих сторон |
| Series ↔ Genre | N : M | `SeriesGenre(seriesId, genreId)`, составной PK | Cascade с обеих сторон |
| User → Rating | 1 : N | `Rating.userId` | **Cascade** (удаление пользователя удаляет его оценки) |
| Film → Rating | 1 : N | `Rating.filmId` (nullable) | **Cascade** |
| Series → Rating | 1 : N | `Rating.seriesId` (nullable) | **Cascade** |

### Правило для Rating
Оценка относится **ровно к одному** объекту: либо `filmId`, либо `seriesId`. PostgreSQL через Prisma не задаёт такое CHECK-ограничение, поэтому правило обеспечивается в Zod-схеме и в `ratings.service.js` (иначе 400). Уникальность «один пользователь, одна оценка на объект» обеспечивают `@@unique([userId, filmId])` и `@@unique([userId, seriesId])`. В PostgreSQL значения `NULL` в уникальных индексах не конфликтуют, поэтому оценки сериалов не мешают оценкам фильмов.

---

## 3. Prisma-схема (`prisma/schema.prisma`)

Это эталон. Агент копирует его **без изменений**.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  user
  admin
}

enum SeriesStatus {
  ongoing
  ended
  cancelled
}

model User {
  id           Int      @id @default(autoincrement())
  email        String   @unique
  name         String
  passwordHash String
  role         Role     @default(user)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  ratings Rating[]
}

model Director {
  id        Int      @id @default(autoincrement())
  name      String
  country   String?
  birthYear Int?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  films  Film[]
  series Series[]

  @@index([name])
}

model Genre {
  id          Int      @id @default(autoincrement())
  name        String   @unique
  description String?
  createdAt   DateTime @default(now())

  films  FilmGenre[]
  series SeriesGenre[]
}

model Film {
  id          Int      @id @default(autoincrement())
  title       String
  description String?
  releaseYear Int
  durationMin Int
  posterUrl   String?
  directorId  Int
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  director Director    @relation(fields: [directorId], references: [id], onDelete: Restrict)
  genres   FilmGenre[]
  ratings  Rating[]

  @@unique([title, releaseYear])
  @@index([directorId])
  @@index([releaseYear])
}

model Series {
  id            Int          @id @default(autoincrement())
  title         String
  description   String?
  startYear     Int
  endYear       Int?
  seasonsCount  Int
  episodesCount Int?
  status        SeriesStatus @default(ongoing)
  posterUrl     String?
  directorId    Int
  createdAt     DateTime     @default(now())
  updatedAt     DateTime     @updatedAt

  director Director      @relation(fields: [directorId], references: [id], onDelete: Restrict)
  genres   SeriesGenre[]
  ratings  Rating[]

  @@unique([title, startYear])
  @@index([directorId])
  @@index([startYear])
}

model FilmGenre {
  filmId  Int
  genreId Int

  film  Film  @relation(fields: [filmId], references: [id], onDelete: Cascade)
  genre Genre @relation(fields: [genreId], references: [id], onDelete: Cascade)

  @@id([filmId, genreId])
  @@index([genreId])
}

model SeriesGenre {
  seriesId Int
  genreId  Int

  series Series @relation(fields: [seriesId], references: [id], onDelete: Cascade)
  genre  Genre  @relation(fields: [genreId], references: [id], onDelete: Cascade)

  @@id([seriesId, genreId])
  @@index([genreId])
}

model Rating {
  id        Int      @id @default(autoincrement())
  score     Int
  comment   String?
  userId    Int
  filmId    Int?
  seriesId  Int?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user   User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  film   Film?   @relation(fields: [filmId], references: [id], onDelete: Cascade)
  series Series? @relation(fields: [seriesId], references: [id], onDelete: Cascade)

  @@unique([userId, filmId])
  @@unique([userId, seriesId])
  @@index([filmId])
  @@index([seriesId])
}
```

---

## 4. Описание полей и ограничений (для Zod и документации)

### User
| Поле | Тип | Ограничения |
|------|-----|-------------|
| id | Int, PK | автоинкремент |
| email | String | уникальный, формат email, хранится в нижнем регистре, до 254 символов |
| name | String | 2–50 символов после trim |
| passwordHash | String | хеш bcrypt, **никогда не отдаётся** |
| role | enum | `user` (по умолчанию), `admin` |

### Director
| Поле | Тип | Ограничения |
|------|-----|-------------|
| name | String | 2–100 символов |
| country | String? | до 60 символов |
| birthYear | Int? | 1850…текущий год |

### Genre
| Поле | Тип | Ограничения |
|------|-----|-------------|
| name | String | уникальный, 2–40 символов |
| description | String? | до 300 символов |

### Film
| Поле | Тип | Ограничения |
|------|-----|-------------|
| title | String | 1–200 символов |
| description | String? | до 2000 символов |
| releaseYear | Int | 1888…(текущий год + 5) |
| durationMin | Int | 1…600 |
| posterUrl | String? | корректный http/https URL, до 500 символов |
| directorId | Int, FK | существующий режиссёр |
| (genreIds) | Int[] | только в запросах: существующие жанры, без повторов, до 10 |

### Series
| Поле | Тип | Ограничения |
|------|-----|-------------|
| title | String | 1–200 символов |
| description | String? | до 2000 символов |
| startYear | Int | 1900…(текущий год + 5) |
| endYear | Int? | не меньше `startYear` |
| seasonsCount | Int | 1…100 |
| episodesCount | Int? | 1…5000 |
| status | enum | `ongoing`, `ended`, `cancelled`; по умолчанию `ongoing` |
| posterUrl | String? | как у Film |
| directorId | Int, FK | существующий режиссёр |
| (genreIds) | Int[] | как у Film |

### Rating
| Поле | Тип | Ограничения |
|------|-----|-------------|
| score | Int | 1…10 |
| comment | String? | до 1000 символов |
| userId | Int, FK | **только из JWT** |
| filmId / seriesId | Int?, FK | ровно одно из двух |

---

## 5. ER-диаграмма (Mermaid)

Этот блок копируется в корневой `README.md` и в пояснительную записку. GitHub отображает Mermaid автоматически.

```mermaid
erDiagram
    USER {
        int id PK
        string email UK
        string name
        string passwordHash
        enum role
        datetime createdAt
        datetime updatedAt
    }
    DIRECTOR {
        int id PK
        string name
        string country
        int birthYear
        datetime createdAt
        datetime updatedAt
    }
    GENRE {
        int id PK
        string name UK
        string description
        datetime createdAt
    }
    FILM {
        int id PK
        string title
        string description
        int releaseYear
        int durationMin
        string posterUrl
        int directorId FK
        datetime createdAt
        datetime updatedAt
    }
    SERIES {
        int id PK
        string title
        string description
        int startYear
        int endYear
        int seasonsCount
        int episodesCount
        enum status
        string posterUrl
        int directorId FK
        datetime createdAt
        datetime updatedAt
    }
    FILM_GENRE {
        int filmId PK, FK
        int genreId PK, FK
    }
    SERIES_GENRE {
        int seriesId PK, FK
        int genreId PK, FK
    }
    RATING {
        int id PK
        int score
        string comment
        int userId FK
        int filmId FK
        int seriesId FK
        datetime createdAt
        datetime updatedAt
    }

    DIRECTOR ||--o{ FILM : "directs"
    DIRECTOR ||--o{ SERIES : "directs"
    FILM ||--o{ FILM_GENRE : "has"
    GENRE ||--o{ FILM_GENRE : "classifies"
    SERIES ||--o{ SERIES_GENRE : "has"
    GENRE ||--o{ SERIES_GENRE : "classifies"
    USER ||--o{ RATING : "writes"
    FILM |o--o{ RATING : "receives"
    SERIES |o--o{ RATING : "receives"
```

Подпись под диаграммой для README и записки: «PK — первичный ключ, FK — внешний ключ, UK — уникальное поле. Film и Genre, Series и Genre связаны многие-ко-многим через таблицы FILM_GENRE и SERIES_GENRE. Оценка (RATING) относится к одному фильму или одному сериалу».

Запасной вариант на случай, если Mermaid не отображается: создать картинку `docs/er-diagram.png` через draw.io или dbdiagram.io по этой же схеме и подключить в README как `![ER](docs/er-diagram.png)`. ТЗ требует диаграмму в обоих местах (README и записка).

---

## 6. Типичные запросы Prisma (ориентир для сервисов)

| Задача | Подход |
|--------|--------|
| Список фильмов с режиссёром и жанрами | `findMany` с `include: { director: { select: { id, name } }, genres: { include: { genre: true } } }` и `skip/take`, плюс `count` с тем же `where`; ответ через mapper |
| Фильм по id с оценками | `findUnique` с include, затем `prisma.rating.aggregate({ _avg: { score: true }, _count: { _all: true }, where: { filmId } })` |
| Режиссёр с фильмами | `findUnique` с `include: { films: true }` |
| Оценки фильма с автором | `rating.findMany({ where: { filmId }, include: { user: { select: { id: true, name: true } } } })` |
| Замена жанров фильма | `update({ data: { genres: { deleteMany: {}, create: genreIds.map(genreId => ({ genreId })) } } })` |
| Любой запрос User | Всегда `select` без `passwordHash` (кроме логина, где хеш нужен только внутри сервиса) |

Фильтр `search` по названию: `title: { contains: search, mode: 'insensitive' }`.
Фильтр `genreId`: `genres: { some: { genreId } }`.
