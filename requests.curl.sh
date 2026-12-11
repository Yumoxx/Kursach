#!/usr/bin/env bash
# =============================================================================
# curl-запросы для проверки API и базы данных (те же проверки, что в requests.http)
#
# Запуск (в Git Bash, сервер должен быть запущен: npm run dev):
#   bash requests.curl.sh
#
# Каждый шаг печатает: название, ожидаемый статус, ответ сервера и фактический статус.
# Скрипт сам удаляет всё, что создаёт, поэтому его можно запускать повторно.
# =============================================================================

BASE="http://localhost:3000/api"
JSON="Content-Type: application/json"

# Достаёт поле из JSON-ответа: echo "$BODY" | field data.accessToken
field() {
  node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{let o;try{o=JSON.parse(s)}catch{o=null}for(const k of process.argv[1].split("."))o=o?.[k];console.log(o??"")})' "$1"
}

PASS=0
FAIL=0
# call "<название>" <ожидаемый статус> <аргументы curl...>
call() {
  local title="$1" expected="$2"; shift 2
  echo
  echo "=== $title (ожидается $expected)"
  local out
  out=$(curl -s -w $'\n%{http_code}' "$@")
  STATUS="${out##*$'\n'}"
  BODY="${out%$'\n'*}"
  echo "$BODY"
  if [ "$STATUS" = "$expected" ]; then
    echo "-> HTTP $STATUS  OK"; PASS=$((PASS + 1))
  else
    echo "-> HTTP $STATUS  ОШИБКА (ожидалось $expected)"; FAIL=$((FAIL + 1))
  fi
}

# --- Логин тестовых пользователей (данные из seed) ---------------------------
ADMIN_TOKEN=$(curl -s -X POST "$BASE/auth/login" -H "$JSON" \
  -d '{"email":"admin@example.com","password":"ChangeMe_Admin123"}' | field data.accessToken)
USER_TOKEN=$(curl -s -X POST "$BASE/auth/login" -H "$JSON" \
  -d '{"email":"user@example.com","password":"User12345!"}' | field data.accessToken)
USER2_TOKEN=$(curl -s -X POST "$BASE/auth/login" -H "$JSON" \
  -d '{"email":"user2@example.com","password":"User12345!"}' | field data.accessToken)

if [ -z "$ADMIN_TOKEN" ] || [ -z "$USER_TOKEN" ] || [ -z "$USER2_TOKEN" ]; then
  echo "Не удалось войти. Запущен ли сервер (npm run dev) и выполнен ли seed (npm run db:seed)?"
  exit 1
fi

# =============================================================================
# 1. Служебное и общие ошибки
# =============================================================================
call "[1] GET /health" 200 "$BASE/health"
call "[2] GET несуществующий маршрут" 404 "$BASE/nope"
call "[3] POST /auth/login с битым JSON" 400 -X POST "$BASE/auth/login" -H "$JSON" -d '{bad'

# =============================================================================
# 2. Аутентификация
# =============================================================================
call "[4] Регистрация" 201 -X POST "$BASE/auth/register" -H "$JSON" \
  -d '{"email":"curl_user@example.com","name":"Curl User","password":"StrongPass123"}'
NEW_USER_ID=$(echo "$BODY" | field data.id)

call "[5] Повторная регистрация (email занят)" 409 -X POST "$BASE/auth/register" -H "$JSON" \
  -d '{"email":"curl_user@example.com","name":"Curl User","password":"StrongPass123"}'

call "[6] Регистрация с role=admin (роль принудительно user)" 201 -X POST "$BASE/auth/register" -H "$JSON" \
  -d '{"email":"curl_fakeadmin@example.com","name":"Fake Admin","password":"StrongPass123","role":"admin"}'
FAKE_ADMIN_ID=$(echo "$BODY" | field data.id)

call "[7] Регистрация со слабым паролем" 400 -X POST "$BASE/auth/register" -H "$JSON" \
  -d '{"email":"weak@example.com","name":"Weak","password":"123"}'

call "[8] Логин (верные данные)" 200 -X POST "$BASE/auth/login" -H "$JSON" \
  -d '{"email":"user@example.com","password":"User12345!"}'

call "[9] Логин с неверным паролем" 401 -X POST "$BASE/auth/login" -H "$JSON" \
  -d '{"email":"user@example.com","password":"WrongPassword123"}'

call "[10] Логин с несуществующим email" 401 -X POST "$BASE/auth/login" -H "$JSON" \
  -d '{"email":"nonexistent@example.com","password":"WrongPassword123"}'

call "[11] GET /auth/me с токеном" 200 "$BASE/auth/me" -H "Authorization: Bearer $USER_TOKEN"
call "[12] GET /auth/me без токена" 401 "$BASE/auth/me"
call "[13] GET /auth/me с подделанным токеном" 401 "$BASE/auth/me" -H "Authorization: Bearer ${USER_TOKEN}x"

# =============================================================================
# 3. Фильмы
# =============================================================================
call "[14] Список фильмов" 200 "$BASE/films"
call "[15] Поиск фильма по названию" 200 "$BASE/films?search=incep"
call "[16] Фильтр по жанру и сортировка" 200 "$BASE/films?genreId=2&sortBy=releaseYear&order=asc"
call "[17] Слишком большой limit" 400 "$BASE/films?limit=500"
call "[18] Фильм по id" 200 "$BASE/films/1"
call "[19] Несуществующий фильм" 404 "$BASE/films/999"
call "[20] Некорректный id" 400 "$BASE/films/abc"

call "[21] Создание фильма (админ)" 201 -X POST "$BASE/films" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"title":"Oppenheimer","description":"The story of J. Robert Oppenheimer.","releaseYear":2023,"durationMin":180,"posterUrl":"https://upload.wikimedia.org/wikipedia/en/4/4a/Oppenheimer_%28film%29.jpg","directorId":1,"genreIds":[1,3]}'
FILM_ID=$(echo "$BODY" | field data.id)

call "[22] Повторное создание (дубликат)" 409 -X POST "$BASE/films" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"title":"Oppenheimer","releaseYear":2023,"durationMin":180,"directorId":1,"genreIds":[1,3]}'

call "[23] Создание без названия" 400 -X POST "$BASE/films" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"releaseYear":2023,"durationMin":180,"directorId":1}'

call "[24] Создание с несуществующим режиссёром" 400 -X POST "$BASE/films" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"title":"Ghost Film","releaseYear":2023,"durationMin":120,"directorId":9999}'

call "[25] Создание без токена" 401 -X POST "$BASE/films" -H "$JSON" \
  -d '{"title":"Unauthorized Film","releaseYear":2023,"durationMin":120,"directorId":1}'

call "[26] Создание обычным пользователем" 403 -X POST "$BASE/films" -H "$JSON" -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"title":"Forbidden Film","releaseYear":2023,"durationMin":120,"directorId":1}'

call "[27] Изменение длительности" 200 -X PATCH "$BASE/films/$FILM_ID" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"durationMin":181}'

call "[28] Изменение с пустым телом" 400 -X PATCH "$BASE/films/$FILM_ID" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{}'

call "[29] Замена жанров" 200 -X PATCH "$BASE/films/$FILM_ID" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"genreIds":[1]}'

call "[30] Изменение несуществующего фильма" 404 -X PATCH "$BASE/films/999" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"durationMin":100}'

call "[31] Оценки фильма" 200 "$BASE/films/1/ratings"
call "[32] Удаление обычным пользователем" 403 -X DELETE "$BASE/films/$FILM_ID" -H "Authorization: Bearer $USER_TOKEN"
call "[33] Удаление админом" 200 -X DELETE "$BASE/films/$FILM_ID" -H "Authorization: Bearer $ADMIN_TOKEN"
call "[34] Фильм после удаления" 404 "$BASE/films/$FILM_ID"

# =============================================================================
# 4. Жанры, режиссёры, сериалы
# =============================================================================
call "[35] Список жанров" 200 "$BASE/genres"

call "[36] Создание жанра" 201 -X POST "$BASE/genres" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"name":"Documentary","description":"Non-fiction films"}'
GENRE_ID=$(echo "$BODY" | field data.id)

call "[37] Дубликат жанра" 409 -X POST "$BASE/genres" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"name":"Drama"}'

call "[38] Создание жанра пользователем" 403 -X POST "$BASE/genres" -H "$JSON" -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"name":"Biography"}'

call "[36-cleanup] Удаление созданного жанра" 200 -X DELETE "$BASE/genres/$GENRE_ID" -H "Authorization: Bearer $ADMIN_TOKEN"

call "[39] Фильмы режиссёра" 200 "$BASE/directors/1/films"
call "[40] Удаление режиссёра, у которого есть фильмы" 409 -X DELETE "$BASE/directors/1" -H "Authorization: Bearer $ADMIN_TOKEN"

call "[41a] Создание режиссёра" 201 -X POST "$BASE/directors" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"name":"Test Director","country":"Canada","birthYear":1975}'
DIRECTOR_ID=$(echo "$BODY" | field data.id)

call "[41b] Удаление режиссёра" 200 -X DELETE "$BASE/directors/$DIRECTOR_ID" -H "Authorization: Bearer $ADMIN_TOKEN"

call "[42a] Список сериалов" 200 "$BASE/series"
call "[42b] Сериал по id" 200 "$BASE/series/1"

call "[43] Сериал с endYear < startYear" 400 -X POST "$BASE/series" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"title":"Bad Year Series","startYear":2020,"endYear":2015,"seasonsCount":2,"directorId":5}'

call "[44a] Создание сериала" 201 -X POST "$BASE/series" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"title":"The Wire","description":"Crime in Baltimore.","startYear":2002,"endYear":2008,"seasonsCount":5,"episodesCount":60,"status":"ended","directorId":5,"genreIds":[1,3]}'
SERIES_ID=$(echo "$BODY" | field data.id)

call "[44b] Удаление сериала" 200 -X DELETE "$BASE/series/$SERIES_ID" -H "Authorization: Bearer $ADMIN_TOKEN"

# =============================================================================
# 5. Оценки и права владельца
# =============================================================================
call "[45] Оценка фильма" 201 -X POST "$BASE/ratings" -H "$JSON" -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"filmId":6,"score":8}'
RATING_ID=$(echo "$BODY" | field data.id)

call "[46] Оценка с подменой userId (берётся из токена)" 201 -X POST "$BASE/ratings" -H "$JSON" -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"filmId":2,"score":8,"userId":999}'
RATING_SPOOF_ID=$(echo "$BODY" | field data.id)

call "[47] Повторная оценка того же фильма" 409 -X POST "$BASE/ratings" -H "$JSON" -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"filmId":6,"score":9}'

call "[48] Оценка сразу фильма и сериала" 400 -X POST "$BASE/ratings" -H "$JSON" -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"filmId":6,"seriesId":1,"score":8}'

call "[49] Оценка вне диапазона (11)" 400 -X POST "$BASE/ratings" -H "$JSON" -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"filmId":1,"score":11}'

call "[50] Оценка несуществующего фильма" 404 -X POST "$BASE/ratings" -H "$JSON" -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"filmId":999,"score":5}'

call "[51] Оценка без токена" 401 -X POST "$BASE/ratings" -H "$JSON" \
  -d '{"filmId":6,"score":8}'

call "[52] Мои оценки" 200 "$BASE/ratings/my" -H "Authorization: Bearer $USER_TOKEN"

call "[53] Изменение своей оценки" 200 -X PATCH "$BASE/ratings/$RATING_ID" -H "$JSON" -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"score":7}'

call "[54] Изменение чужой оценки" 403 -X PATCH "$BASE/ratings/$RATING_ID" -H "$JSON" -H "Authorization: Bearer $USER2_TOKEN" \
  -d '{"score":3}'

call "[55] Удаление чужой оценки" 403 -X DELETE "$BASE/ratings/$RATING_ID" -H "Authorization: Bearer $USER2_TOKEN"

call "[56] Админ меняет чужую оценку (нельзя)" 403 -X PATCH "$BASE/ratings/$RATING_ID" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"score":4}'

call "[57] Админ удаляет чужую оценку (модерация)" 200 -X DELETE "$BASE/ratings/$RATING_ID" -H "Authorization: Bearer $ADMIN_TOKEN"

call "[46-cleanup] Удаление оценки из шага 46" 200 -X DELETE "$BASE/ratings/$RATING_SPOOF_ID" -H "Authorization: Bearer $ADMIN_TOKEN"

# =============================================================================
# 6. Пользователи (только админ)
# =============================================================================
call "[58] Список пользователей без токена" 401 "$BASE/users"
call "[59] Список пользователей обычным пользователем" 403 "$BASE/users" -H "Authorization: Bearer $USER_TOKEN"
call "[60] Список пользователей админом" 200 "$BASE/users" -H "Authorization: Bearer $ADMIN_TOKEN"

call "[61] Назначение роли admin пользователю 3" 200 -X PATCH "$BASE/users/3/role" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"role":"admin"}'

call "[61-restore] Возврат роли user" 200 -X PATCH "$BASE/users/3/role" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"role":"user"}'

call "[62] Админ меняет роль сам себе" 403 -X PATCH "$BASE/users/1/role" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"role":"user"}'

call "[63] Админ удаляет сам себя" 403 -X DELETE "$BASE/users/1" -H "Authorization: Bearer $ADMIN_TOKEN"

call "[64] Недопустимая роль" 400 -X PATCH "$BASE/users/3/role" -H "$JSON" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"role":"superuser"}'

# Токен пользователя из шага 4, чтобы проверить его после удаления
DELETED_TOKEN=$(curl -s -X POST "$BASE/auth/login" -H "$JSON" \
  -d '{"email":"curl_user@example.com","password":"StrongPass123"}' | field data.accessToken)

call "[65] Удаление пользователя из шага 4" 200 -X DELETE "$BASE/users/$NEW_USER_ID" -H "Authorization: Bearer $ADMIN_TOKEN"
call "[66] Старый токен удалённого пользователя" 401 "$BASE/auth/me" -H "Authorization: Bearer $DELETED_TOKEN"

call "[6-cleanup] Удаление пользователя из шага 6" 200 -X DELETE "$BASE/users/$FAKE_ADMIN_ID" -H "Authorization: Bearer $ADMIN_TOKEN"

echo
echo "============================================="
echo "Итого: успешно $PASS, с ошибками $FAIL"
echo "============================================="
