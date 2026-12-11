# ER-диаграмма базы данных — Movie & Series Catalog REST API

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

> PK — первичный ключ, FK — внешний ключ, UK — уникальное поле. Film и Genre, Series и Genre связаны многие-ко-многим через таблицы `FILM_GENRE` и `SERIES_GENRE`. Оценка (`RATING`) относится к одному фильму или одному сериалу.

## Описание сущностей и связей

| Сущность | Назначение | Ключевые ограничения |
|----------|-----------|----------------------|
| `USER` | Пользователи системы (`user`, `admin`) | Уникальный `email`, пароль хранится в `passwordHash` |
| `DIRECTOR` | Режиссёры фильмов и сериалов | Связь `1:N` с `FILM` и `SERIES` (`ON DELETE RESTRICT`) |
| `GENRE` | Жанры каталога | Уникальное `name`, связь `N:M` через `FILM_GENRE` и `SERIES_GENRE` |
| `FILM` | Фильмы (основная сущность CRUD) | Уникальная пара `(title, releaseYear)` |
| `SERIES` | Сериалы | Уникальная пара `(title, startYear)`, `status` (`ongoing`, `ended`, `cancelled`) |
| `FILM_GENRE` | Связующая таблица `Film ↔ Genre` | Составной PK `(filmId, genreId)`, `ON DELETE CASCADE` |
| `SERIES_GENRE` | Связующая таблица `Series ↔ Genre` | Составной PK `(seriesId, genreId)`, `ON DELETE CASCADE` |
| `RATING` | Оценки пользователей (1–10) | Уникальные `(userId, filmId)` и `(userId, seriesId)`, `ON DELETE CASCADE` |
