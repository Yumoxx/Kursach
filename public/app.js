import { ApiError, apiRequest, getStoredToken, setStoredToken } from './api.js';

const state = {
  user: null,
  tab: 'films',
  genres: [],
  directors: [],
  catalogPage: 1,
  directorsPage: 1,
  myRatingsPage: 1,
  adminTab: 'films',
  adminPage: 1,
  authMode: 'login',
  myRatingsByTarget: new Map(),
};

const GENRE_LABELS = {
  Drama: 'Драма',
  'Sci-Fi': 'Фантастика',
  Crime: 'Криминал',
  Thriller: 'Триллер',
  Comedy: 'Комедия',
  Animation: 'Анимация',
  Fantasy: 'Фэнтези',
  Action: 'Боевик',
};

const STATUS_LABELS = {
  ongoing: 'Идёт',
  ended: 'Завершён',
  cancelled: 'Отменён',
};

const ROLE_LABELS = {
  user: 'Пользователь',
  admin: 'Админ',
};

function formatGenre(name) {
  return GENRE_LABELS[name] || name;
}

function formatStatus(status) {
  return STATUS_LABELS[status] || status;
}

function formatRole(role) {
  return ROLE_LABELS[role] || role;
}

function formatPosterSrc(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.pathname.startsWith('/posters/')) {
      return parsed.pathname;
    }
    return parsed.href;
  } catch {
    return url;
  }
}

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatErrorMessage(err) {
  if (err instanceof ApiError && err.details?.length) {
    const detailsText = err.details
      .map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
      .join('; ');
    return `${err.message} (${detailsText})`;
  }
  return err?.message || 'Произошла ошибка';
}

function showToast(message, type = 'info') {
  const container = $('#toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

function openModal(id) {
  $(`#${id}`).classList.remove('hidden');
}

function closeModal(id) {
  $(`#${id}`).classList.add('hidden');
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('ru-RU', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function nullableTrimmed(val) {
  const trimmed = String(val ?? '').trim();
  return trimmed === '' ? null : trimmed;
}

function nullableInt(val) {
  const trimmed = String(val ?? '').trim();
  return trimmed === '' ? null : Number(trimmed);
}

function renderPagination(containerSelector, meta, onPage) {
  const el = $(containerSelector);
  if (!meta || meta.totalPages <= 1) {
    el.innerHTML = '';
    return;
  }

  const { page, totalPages, total } = meta;
  el.innerHTML = `
    <button type="button" class="btn btn-secondary btn-xs" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>
      &larr; Назад
    </button>
    <span class="meta-text">Страница ${page} из ${totalPages} (всего: ${total})</span>
    <button type="button" class="btn btn-secondary btn-xs" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>
      Вперёд &rarr;
    </button>
  `;

  el.querySelectorAll('button[data-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetPage = Number(btn.dataset.page);
      if (targetPage >= 1 && targetPage <= totalPages) {
        onPage(targetPage);
      }
    });
  });
}

// ============================================================================
// Auth & Navigation
// ============================================================================

function renderAuthBar() {
  const authBar = $('#authBar');
  const navMyRatings = $('#navMyRatings');
  const navAdmin = $('#navAdmin');
  const quickAddBtn = $('#btnQuickAddMedia');

  if (state.user) {
    const roleClass = state.user.role === 'admin' ? 'role-admin' : 'role-user';
    authBar.innerHTML = `
      <div class="user-pill">
        <span>${escapeHtml(state.user.name)}</span>
        <span class="role-badge ${roleClass}">${escapeHtml(formatRole(state.user.role))}</span>
      </div>
      <button type="button" class="btn btn-ghost btn-xs" id="btnLogout">Выйти</button>
    `;
    $('#btnLogout').addEventListener('click', logout);
    navMyRatings.classList.remove('hidden');
    navAdmin.classList.toggle('hidden', state.user.role !== 'admin');
  } else {
    authBar.innerHTML = `
      <button type="button" class="btn btn-ghost btn-xs" id="btnOpenLogin">Войти</button>
      <button type="button" class="btn btn-primary btn-xs" id="btnOpenRegister">Регистрация</button>
    `;
    $('#btnOpenLogin').addEventListener('click', () => openAuthModal('login'));
    $('#btnOpenRegister').addEventListener('click', () => openAuthModal('register'));
    navMyRatings.classList.add('hidden');
    navAdmin.classList.add('hidden');
  }

  const canQuickAdd =
    state.user?.role === 'admin' && (state.tab === 'films' || state.tab === 'series');
  quickAddBtn.classList.toggle('hidden', !canQuickAdd);
  if (canQuickAdd) {
    quickAddBtn.textContent = state.tab === 'films' ? '+ Добавить фильм' : '+ Добавить сериал';
  }
}

function openAuthModal(mode = 'login') {
  state.authMode = mode;
  const isRegister = mode === 'register';

  $('#authModalTitle').textContent = isRegister ? 'Регистрация' : 'Вход в аккаунт';
  $('#authSubmitBtn').textContent = isRegister ? 'Создать аккаунт' : 'Войти';
  $('#authNameWrap').classList.toggle('hidden', !isRegister);
  $('#authName').required = isRegister;
  $('#authDemoBox').classList.toggle('hidden', isRegister);
  $('#authFormError').classList.add('hidden');

  $$('[data-auth-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.authMode === mode);
  });

  openModal('authModal');
}

async function restoreSession() {
  const token = getStoredToken();
  if (!token) {
    state.user = null;
    return;
  }

  try {
    const res = await apiRequest('/auth/me');
    state.user = res.data;
    await refreshMyRatingsIndex();
  } catch {
    setStoredToken(null);
    state.user = null;
    state.myRatingsByTarget.clear();
  }
}

async function refreshMyRatingsIndex() {
  state.myRatingsByTarget.clear();
  if (!state.user) return;

  try {
    const res = await apiRequest('/ratings/my', { query: { page: 1, limit: 50 } });
    for (const r of res.data) {
      if (r.film) state.myRatingsByTarget.set(`film:${r.film.id}`, r);
      if (r.series) state.myRatingsByTarget.set(`series:${r.series.id}`, r);
    }
  } catch {
    // Non-fatal; detail view still handles 409 gracefully if user has >50 ratings.
  }
}

function logout() {
  setStoredToken(null);
  state.user = null;
  state.myRatingsByTarget.clear();
  showToast('Вы вышли из аккаунта', 'info');
  if (state.tab === 'my-ratings' || state.tab === 'admin') {
    switchTab('films');
  } else {
    renderAuthBar();
  }
}

async function loadReferenceData() {
  const [genresRes, directorsRes] = await Promise.all([
    apiRequest('/genres', { auth: false }),
    apiRequest('/directors', { query: { page: 1, limit: 50 }, auth: false }),
  ]);
  state.genres = genresRes.data || [];
  state.directors = directorsRes.data || [];

  const genreSelect = $('#filterGenre');
  const prevGenre = genreSelect.value;
  genreSelect.innerHTML =
    '<option value="">Все жанры</option>' +
    state.genres.map((g) => `<option value="${g.id}">${escapeHtml(formatGenre(g.name))}</option>`).join('');
  genreSelect.value = prevGenre;

  const directorSelect = $('#filterDirector');
  const prevDirector = directorSelect.value;
  directorSelect.innerHTML =
    '<option value="">Все режиссёры</option>' +
    state.directors.map((d) => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join('');
  directorSelect.value = prevDirector;
}

function switchTab(tab) {
  if ((tab === 'my-ratings' && !state.user) || (tab === 'admin' && state.user?.role !== 'admin')) {
    tab = 'films';
  }

  state.tab = tab;
  $$('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  $('#viewCatalog').classList.toggle('hidden', tab !== 'films' && tab !== 'series');
  $('#viewDirectors').classList.toggle('hidden', tab !== 'directors');
  $('#viewMyRatings').classList.toggle('hidden', tab !== 'my-ratings');
  $('#viewAdmin').classList.toggle('hidden', tab !== 'admin');

  renderAuthBar();

  if (tab === 'films' || tab === 'series') {
    configureCatalogFilters(tab);
    state.catalogPage = 1;
    loadCatalog();
  } else if (tab === 'directors') {
    state.directorsPage = 1;
    loadDirectors();
  } else if (tab === 'my-ratings') {
    state.myRatingsPage = 1;
    loadMyRatings();
  } else if (tab === 'admin') {
    state.adminPage = 1;
    loadAdminView();
  }
}

// ============================================================================
// Films & Series Catalog
// ============================================================================

function configureCatalogFilters(type) {
  const isFilms = type === 'films';
  $('#catalogTitle').textContent = isFilms ? 'Каталог фильмов' : 'Каталог сериалов';
  $('#catalogSubtitle').textContent = isFilms
    ? 'Фильтрация по жанрам, режиссёрам и годам, сортировка и оценки'
    : 'Сериалы с фильтром по статусу, годам показа и жанрам';

  $$('.film-only-filter').forEach((el) => el.classList.toggle('hidden', !isFilms));
  $$('.series-only-filter').forEach((el) => el.classList.toggle('hidden', isFilms));

  const sortSelect = $('#filterSortBy');
  const currentSort = sortSelect.value;
  const yearKey = isFilms ? 'releaseYear' : 'startYear';
  const yearLabel = isFilms ? 'По году выхода' : 'По году начала';
  sortSelect.innerHTML = `
    <option value="createdAt">По дате добавления</option>
    <option value="${yearKey}">${yearLabel}</option>
    <option value="title">По названию</option>
  `;
  if (currentSort === 'title' || currentSort === 'createdAt') {
    sortSelect.value = currentSort;
  } else if (currentSort === 'releaseYear' || currentSort === 'startYear') {
    sortSelect.value = yearKey;
  }
}

function getCatalogQuery() {
  const isFilms = state.tab === 'films';
  const query = {
    page: state.catalogPage,
    limit: 12,
    search: $('#filterSearch').value.trim(),
    genreId: $('#filterGenre').value,
    directorId: $('#filterDirector').value,
    sortBy: $('#filterSortBy').value,
    order: $('#filterOrder').value,
  };

  if (isFilms) {
    query.yearFrom = $('#filterYearFrom').value.trim();
    query.yearTo = $('#filterYearTo').value.trim();
  } else {
    query.status = $('#filterStatus').value;
    query.year = $('#filterSeriesYear').value.trim();
  }

  return query;
}

async function loadCatalog() {
  const type = state.tab === 'series' ? 'series' : 'films';
  const grid = $('#catalogGrid');
  grid.innerHTML = '<div class="empty-state">Загрузка каталога...</div>';

  try {
    const res = await apiRequest(`/${type}`, { query: getCatalogQuery(), auth: false });
    const items = res.data || [];
    const meta = res.meta;

    $('#catalogMeta').textContent = meta
      ? `Найдено: ${meta.total} · страница ${meta.page} из ${Math.max(meta.totalPages, 1)}`
      : '';

    if (items.length === 0) {
      grid.innerHTML = '<div class="empty-state">По вашему запросу ничего не найдено.</div>';
      $('#catalogPagination').innerHTML = '';
      return;
    }

    grid.innerHTML = items.map((item) => renderMediaCard(type, item)).join('');
    attachCatalogCardListeners(type);
    renderPagination('#catalogPagination', meta, (page) => {
      state.catalogPage = page;
      loadCatalog();
    });
  } catch (err) {
    grid.innerHTML = `<div class="empty-state">${escapeHtml(formatErrorMessage(err))}</div>`;
  }
}

function renderMediaCard(type, item) {
  const isFilm = type === 'films';
  const yearLabel = isFilm
    ? `${item.releaseYear}`
    : `${item.startYear}${item.endYear ? `–${item.endYear}` : '–...'}`;
  const durationLabel = isFilm
    ? `${item.durationMin} мин`
    : `${item.seasonsCount} сез.${item.episodesCount ? ` · ${item.episodesCount} сер.` : ''}`;
  const initials = escapeHtml((item.title || '?').slice(0, 2).toUpperCase());

  const posterSrc = formatPosterSrc(item.posterUrl);
  const posterHtml = posterSrc
    ? `<img src="${escapeHtml(posterSrc)}" alt="${escapeHtml(item.title)}" onerror="this.remove()" />`
    : `<div class="poster-fallback"><strong>${initials}</strong><span>${isFilm ? 'ФИЛЬМ' : 'СЕРИАЛ'}</span></div>`;

  const statusHtml = !isFilm
    ? `<span class="status-pill status-${escapeHtml(item.status)}">${escapeHtml(formatStatus(item.status))}</span>`
    : '';

  const genresHtml = (item.genres || [])
    .map((g) => `<span class="chip">${escapeHtml(formatGenre(g.name))}</span>`)
    .join('');

  return `
    <article class="media-card">
      <div class="poster-box">
        ${posterHtml}
        <span class="year-pill">${escapeHtml(yearLabel)}</span>
        ${statusHtml}
      </div>
      <div class="media-body">
        <h3 class="media-title">${escapeHtml(item.title)}</h3>
        <div class="media-meta">
          <button type="button" class="link-btn" data-director-id="${item.director.id}">
            ${escapeHtml(item.director.name)}
          </button>
          <span>${escapeHtml(durationLabel)}</span>
        </div>
        <p class="media-desc">${escapeHtml(item.description || 'Описание отсутствует.')}</p>
        <div class="genre-chips">${genresHtml}</div>
        <div class="media-actions">
          <button type="button" class="btn btn-secondary btn-xs btn-block" data-detail-id="${item.id}">
            Подробнее и оценки
          </button>
        </div>
      </div>
    </article>
  `;
}

function attachCatalogCardListeners(type) {
  $('#catalogGrid')
    .querySelectorAll('[data-detail-id]')
    .forEach((btn) => {
      btn.addEventListener('click', () => openDetailModal(type, Number(btn.dataset.detailId)));
    });

  $('#catalogGrid')
    .querySelectorAll('[data-director-id]')
    .forEach((btn) => {
      btn.addEventListener('click', () => openDirectorModal(Number(btn.dataset.directorId)));
    });
}

// ============================================================================
// Detail & Ratings Modal
// ============================================================================

async function openDetailModal(type, id, ratingsPage = 1) {
  $('#detailModalTitle').textContent = 'Загрузка...';
  $('#detailModalBody').innerHTML = '<div class="empty-state">Загрузка данных...</div>';
  openModal('detailModal');

  try {
    const [itemRes, ratingsRes] = await Promise.all([
      apiRequest(`/${type}/${id}`, { auth: false }),
      apiRequest(`/${type}/${id}/ratings`, { query: { page: ratingsPage, limit: 5 }, auth: false }),
    ]);

    const item = itemRes.data;
    const isFilm = type === 'films';
    const singular = isFilm ? 'film' : 'series';
    const myRating = state.myRatingsByTarget.get(`${singular}:${item.id}`) || null;
    const stats = item.ratingStats || { average: null, count: 0 };

    $('#detailModalTitle').textContent = item.title;

    const specs = isFilm
      ? `Год: ${item.releaseYear} · Длительность: ${item.durationMin} мин`
      : `Годы: ${item.startYear}${item.endYear ? `–${item.endYear}` : '–н.в.'} · Сезонов: ${item.seasonsCount}${
          item.episodesCount ? ` · Серий: ${item.episodesCount}` : ''
        } · Статус: ${formatStatus(item.status)}`;

    const genresHtml = (item.genres || [])
      .map((g) => `<span class="chip">${escapeHtml(formatGenre(g.name))}</span>`)
      .join('');

    const detailPosterSrc = formatPosterSrc(item.posterUrl);
    const detailPosterHtml = detailPosterSrc
      ? `<img src="${escapeHtml(detailPosterSrc)}" alt="${escapeHtml(item.title)}" onerror="this.remove()" />`
      : `<div class="poster-fallback"><strong>${escapeHtml((item.title || '?').slice(0, 2).toUpperCase())}</strong><span>${isFilm ? 'ФИЛЬМ' : 'СЕРИАЛ'}</span></div>`;

    const rateSectionHtml = state.user
      ? renderInlineRateBox(singular, item.id, myRating)
      : `<div class="rate-box"><span class="meta-text">Войдите в аккаунт, чтобы поставить оценку или написать отзыв.</span></div>`;

    const reviews = ratingsRes.data || [];
    const reviewsHtml =
      reviews.length === 0
        ? '<div class="empty-state">Пока нет оценок. Будьте первым!</div>'
        : reviews
            .map(
              (r) => `
          <div class="rating-item">
            <div>
              <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px;">
                <strong>${escapeHtml(r.user?.name || 'Пользователь')}</strong>
                <span class="meta-text">${formatDate(r.createdAt)}</span>
              </div>
              <p style="margin:0;color:var(--text-muted);font-size:0.9rem;">
                ${escapeHtml(r.comment || 'Без комментария')}
              </p>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="score-badge">★ ${r.score}/10</span>
              ${
                state.user?.role === 'admin'
                  ? `<button type="button" class="btn btn-danger btn-xs" data-mod-delete-rating="${r.id}">Удалить</button>`
                  : ''
              }
            </div>
          </div>
        `,
            )
            .join('');

    $('#detailModalBody').innerHTML = `
      <div class="detail-hero">
        <div class="detail-poster">${detailPosterHtml}</div>
        <div class="detail-summary">
          <div class="detail-stats">
            <span class="score-badge">★ ${stats.average !== null ? stats.average : '—'} / 10</span>
            <span class="meta-text">Оценок: ${stats.count}</span>
            <span class="meta-text">·</span>
            <span class="meta-text">${escapeHtml(specs)}</span>
          </div>
          <div>
            <span class="meta-text">Режиссёр:</span>
            <button type="button" class="link-btn" id="detailDirectorLink">${escapeHtml(item.director.name)}</button>
          </div>
          <p style="margin:0;">${escapeHtml(item.description || 'Описание отсутствует.')}</p>
          <div class="genre-chips">${genresHtml}</div>
        </div>
      </div>

      ${rateSectionHtml}

      <h3 class="reviews-heading">Отзывы пользователей</h3>
      <div class="stack-list">${reviewsHtml}</div>
      <div id="detailRatingsPagination" class="pagination"></div>
    `;

    $('#detailDirectorLink').addEventListener('click', () => {
      closeModal('detailModal');
      openDirectorModal(item.director.id);
    });

    if (state.user) {
      bindInlineRateHandlers(type, singular, item.id, myRating);
    }

    $('#detailModalBody')
      .querySelectorAll('[data-mod-delete-rating]')
      .forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ratingId = Number(btn.dataset.modDeleteRating);
          try {
            await apiRequest(`/ratings/${ratingId}`, { method: 'DELETE' });
            showToast('Оценка удалена модератором', 'success');
            await refreshMyRatingsIndex();
            await openDetailModal(type, id, ratingsPage);
          } catch (err) {
            showToast(formatErrorMessage(err), 'error');
          }
        });
      });

    renderPagination('#detailRatingsPagination', ratingsRes.meta, (p) => openDetailModal(type, id, p));
  } catch (err) {
    $('#detailModalBody').innerHTML = `<div class="empty-state">${escapeHtml(formatErrorMessage(err))}</div>`;
  }
}

function renderInlineRateBox(singular, itemId, myRating) {
  const currentScore = myRating?.score ?? 8;
  const currentComment = myRating?.comment ?? '';
  const options = Array.from({ length: 10 }, (_, idx) => 10 - idx)
    .map((n) => `<option value="${n}" ${n === currentScore ? 'selected' : ''}>${n} / 10</option>`)
    .join('');

  return `
    <form class="rate-box form-stack" id="inlineRateForm">
      <h3>${myRating ? 'Ваша оценка' : 'Оценить'}</h3>
      <div class="form-row">
        <label class="field">
          <span>Оценка (1–10)</span>
          <select id="inlineRateScore">${options}</select>
        </label>
        <label class="field" style="grid-column: span 2;">
          <span>Комментарий (необязательно)</span>
          <input type="text" id="inlineRateComment" maxlength="1000" value="${escapeHtml(currentComment)}" placeholder="Поделитесь впечатлением..." />
        </label>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="submit" class="btn btn-primary btn-xs">
          ${myRating ? 'Обновить оценку' : 'Отправить оценку'}
        </button>
        ${
          myRating
            ? `<button type="button" class="btn btn-danger btn-xs" id="btnDeleteMyInlineRating">Удалить мою оценку</button>`
            : ''
        }
      </div>
    </form>
  `;
}

function bindInlineRateHandlers(type, singular, itemId, myRating) {
  $('#inlineRateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const score = Number($('#inlineRateScore').value);
    const comment = nullableTrimmed($('#inlineRateComment').value);

    try {
      if (myRating) {
        await apiRequest(`/ratings/${myRating.id}`, {
          method: 'PATCH',
          body: { score, comment },
        });
        showToast('Оценка обновлена', 'success');
      } else {
        const body = singular === 'film' ? { filmId: itemId, score, comment } : { seriesId: itemId, score, comment };
        await apiRequest('/ratings', { method: 'POST', body });
        showToast('Оценка сохранена', 'success');
      }
      await refreshMyRatingsIndex();
      await openDetailModal(type, itemId, 1);
    } catch (err) {
      showToast(formatErrorMessage(err), 'error');
    }
  });

  const deleteBtn = $('#btnDeleteMyInlineRating');
  if (deleteBtn && myRating) {
    deleteBtn.addEventListener('click', async () => {
      try {
        await apiRequest(`/ratings/${myRating.id}`, { method: 'DELETE' });
        showToast('Ваша оценка удалена', 'success');
        await refreshMyRatingsIndex();
        await openDetailModal(type, itemId, 1);
      } catch (err) {
        showToast(formatErrorMessage(err), 'error');
      }
    });
  }
}

// ============================================================================
// Directors View & Modal
// ============================================================================

async function loadDirectors() {
  const grid = $('#directorsGrid');
  grid.innerHTML = '<div class="empty-state">Загрузка режиссёров...</div>';

  try {
    const res = await apiRequest('/directors', {
      query: {
        page: state.directorsPage,
        limit: 12,
        search: $('#directorsSearch').value.trim(),
      },
      auth: false,
    });
    const list = res.data || [];

    if (list.length === 0) {
      grid.innerHTML = '<div class="empty-state">Режиссёры не найдены.</div>';
      $('#directorsPagination').innerHTML = '';
      return;
    }

    grid.innerHTML = list
      .map(
        (d) => `
        <article class="director-card" data-dir-id="${d.id}">
          <h3>${escapeHtml(d.name)}</h3>
          <p>${escapeHtml(d.country || 'Страна не указана')} · ${d.birthYear ? `${d.birthYear} г.р.` : 'год неизвестен'}</p>
        </article>
      `,
      )
      .join('');

    grid.querySelectorAll('[data-dir-id]').forEach((card) => {
      card.addEventListener('click', () => openDirectorModal(Number(card.dataset.dirId)));
    });

    renderPagination('#directorsPagination', res.meta, (p) => {
      state.directorsPage = p;
      loadDirectors();
    });
  } catch (err) {
    grid.innerHTML = `<div class="empty-state">${escapeHtml(formatErrorMessage(err))}</div>`;
  }
}

async function openDirectorModal(id) {
  $('#directorModalTitle').textContent = 'Загрузка...';
  $('#directorModalBody').innerHTML = '<div class="empty-state">Загрузка...</div>';
  openModal('directorModal');

  try {
    const [infoRes, filmsRes] = await Promise.all([
      apiRequest(`/directors/${id}`, { auth: false }),
      apiRequest(`/directors/${id}/films`, { auth: false }),
    ]);

    const d = infoRes.data;
    const films = filmsRes.data.films || [];
    $('#directorModalTitle').textContent = d.name;

    const filmsHtml =
      films.length === 0
        ? '<div class="empty-state">Фильмы этого режиссёра пока не добавлены.</div>'
        : films
            .map(
              (f) => `
          <div class="rating-item">
            <div>
              <strong>${escapeHtml(f.title)}</strong>
              <div class="meta-text">${f.releaseYear} · ${f.durationMin} мин</div>
            </div>
            <button type="button" class="btn btn-secondary btn-xs" data-open-film="${f.id}">Открыть</button>
          </div>
        `,
            )
            .join('');

    $('#directorModalBody').innerHTML = `
      <div class="detail-summary">
        <div class="meta-text">
          Страна: <strong>${escapeHtml(d.country || '—')}</strong> ·
          Год рождения: <strong>${d.birthYear ?? '—'}</strong> ·
          Фильмов: <strong>${d.filmsCount}</strong> ·
          Сериалов: <strong>${d.seriesCount}</strong>
        </div>
      </div>
      <h3 class="reviews-heading">Фильмы режиссёра</h3>
      <div class="stack-list">${filmsHtml}</div>
    `;

    $('#directorModalBody')
      .querySelectorAll('[data-open-film]')
      .forEach((btn) => {
        btn.addEventListener('click', () => {
          closeModal('directorModal');
          openDetailModal('films', Number(btn.dataset.openFilm));
        });
      });
  } catch (err) {
    $('#directorModalBody').innerHTML = `<div class="empty-state">${escapeHtml(formatErrorMessage(err))}</div>`;
  }
}

// ============================================================================
// My Ratings View
// ============================================================================

async function loadMyRatings() {
  const listEl = $('#myRatingsList');
  listEl.innerHTML = '<div class="empty-state">Загрузка ваших оценок...</div>';

  try {
    const res = await apiRequest('/ratings/my', {
      query: { page: state.myRatingsPage, limit: 10 },
    });
    const ratings = res.data || [];

    if (ratings.length === 0) {
      listEl.innerHTML = '<div class="empty-state">Вы ещё не поставили ни одной оценки.</div>';
      $('#myRatingsPagination').innerHTML = '';
      return;
    }

    listEl.innerHTML = ratings
      .map((r) => {
        const isFilm = Boolean(r.film);
        const target = isFilm ? r.film : r.series;
        const type = isFilm ? 'films' : 'series';
        const kindLabel = isFilm ? 'Фильм' : 'Сериал';

        return `
          <div class="rating-item">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                <span class="chip">${kindLabel}</span>
                <button type="button" class="link-btn" data-open-media="${type}:${target.id}">
                  <strong>${escapeHtml(target.title)}</strong>
                </button>
                <span class="meta-text">${formatDate(r.updatedAt)}</span>
              </div>
              <p style="margin:0;color:var(--text-muted);font-size:0.9rem;">
                ${escapeHtml(r.comment || 'Без комментария')}
              </p>
            </div>
            <div class="table-actions">
              <span class="score-badge">★ ${r.score}/10</span>
              <button type="button" class="btn btn-secondary btn-xs" data-open-media="${type}:${target.id}">
                Изменить
              </button>
              <button type="button" class="btn btn-danger btn-xs" data-delete-my-rating="${r.id}">
                Удалить
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-open-media]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [type, id] = btn.dataset.openMedia.split(':');
        openDetailModal(type, Number(id));
      });
    });

    listEl.querySelectorAll('[data-delete-my-rating]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiRequest(`/ratings/${Number(btn.dataset.deleteMyRating)}`, { method: 'DELETE' });
          showToast('Оценка удалена', 'success');
          await refreshMyRatingsIndex();
          loadMyRatings();
        } catch (err) {
          showToast(formatErrorMessage(err), 'error');
        }
      });
    });

    renderPagination('#myRatingsPagination', res.meta, (p) => {
      state.myRatingsPage = p;
      loadMyRatings();
    });
  } catch (err) {
    listEl.innerHTML = `<div class="empty-state">${escapeHtml(formatErrorMessage(err))}</div>`;
  }
}

// ============================================================================
// Admin Panel
// ============================================================================

function switchAdminTab(adminTab) {
  state.adminTab = adminTab;
  state.adminPage = 1;
  $$('#adminSubtabs .subtab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.adminTab === adminTab);
  });
  $('#adminUsersFilters').classList.toggle('hidden', adminTab !== 'users');
  $('#btnAdminCreate').classList.toggle('hidden', adminTab === 'users');
  loadAdminView();
}

async function loadAdminView() {
  const wrap = $('#adminTableWrap');
  wrap.innerHTML = '<div style="padding:20px;" class="meta-text">Загрузка...</div>';

  try {
    if (state.adminTab === 'films') {
      const res = await apiRequest('/films', {
        query: { page: state.adminPage, limit: 10, sortBy: 'createdAt', order: 'desc' },
      });
      renderAdminFilms(res);
    } else if (state.adminTab === 'series') {
      const res = await apiRequest('/series', { query: { page: state.adminPage, limit: 10 } });
      renderAdminSeries(res);
    } else if (state.adminTab === 'genres') {
      const res = await apiRequest('/genres');
      renderAdminGenres(res);
    } else if (state.adminTab === 'directors') {
      const res = await apiRequest('/directors', { query: { page: state.adminPage, limit: 10 } });
      renderAdminDirectors(res);
    } else if (state.adminTab === 'users') {
      const res = await apiRequest('/users', {
        query: {
          page: state.adminPage,
          limit: 10,
          search: $('#adminUsersSearch').value.trim(),
          role: $('#adminUsersRole').value,
        },
      });
      renderAdminUsers(res);
    }
  } catch (err) {
    wrap.innerHTML = `<div style="padding:20px;" class="form-error">${escapeHtml(formatErrorMessage(err))}</div>`;
  }
}

function renderAdminFilms(res) {
  const rows = (res.data || [])
    .map(
      (f) => `
      <tr>
        <td>${f.id}</td>
        <td><strong>${escapeHtml(f.title)}</strong></td>
        <td>${f.releaseYear}</td>
        <td>${f.durationMin} мин</td>
        <td>${escapeHtml(f.director.name)}</td>
        <td>${(f.genres || []).map((g) => escapeHtml(formatGenre(g.name))).join(', ') || '—'}</td>
        <td>
          <div class="table-actions">
            <button type="button" class="btn btn-secondary btn-xs" data-edit-film="${f.id}">Изм.</button>
            <button type="button" class="btn btn-danger btn-xs" data-del-film="${f.id}">Удал.</button>
          </div>
        </td>
      </tr>
    `,
    )
    .join('');

  $('#adminTableWrap').innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Название</th><th>Год</th><th>Мин</th><th>Режиссёр</th><th>Жанры</th><th>Действия</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="7">Нет записей</td></tr>'}</tbody>
    </table>
  `;

  $('#adminTableWrap')
    .querySelectorAll('[data-edit-film]')
    .forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = res.data.find((f) => f.id === Number(btn.dataset.editFilm));
        openAdminMediaForm('films', item);
      }),
    );

  $('#adminTableWrap')
    .querySelectorAll('[data-del-film]')
    .forEach((btn) =>
      btn.addEventListener('click', () => deleteAdminEntity('/films', Number(btn.dataset.delFilm), 'Фильм удалён')),
    );

  renderPagination('#adminPagination', res.meta, (p) => {
    state.adminPage = p;
    loadAdminView();
  });
}

function renderAdminSeries(res) {
  const rows = (res.data || [])
    .map(
      (s) => `
      <tr>
        <td>${s.id}</td>
        <td><strong>${escapeHtml(s.title)}</strong></td>
        <td>${s.startYear}${s.endYear ? `–${s.endYear}` : '–...'}</td>
        <td>${s.seasonsCount}</td>
        <td>${escapeHtml(formatStatus(s.status))}</td>
        <td>${escapeHtml(s.director.name)}</td>
        <td>
          <div class="table-actions">
            <button type="button" class="btn btn-secondary btn-xs" data-edit-series="${s.id}">Изм.</button>
            <button type="button" class="btn btn-danger btn-xs" data-del-series="${s.id}">Удал.</button>
          </div>
        </td>
      </tr>
    `,
    )
    .join('');

  $('#adminTableWrap').innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Название</th><th>Годы</th><th>Сезонов</th><th>Статус</th><th>Режиссёр</th><th>Действия</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="7">Нет записей</td></tr>'}</tbody>
    </table>
  `;

  $('#adminTableWrap')
    .querySelectorAll('[data-edit-series]')
    .forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = res.data.find((s) => s.id === Number(btn.dataset.editSeries));
        openAdminMediaForm('series', item);
      }),
    );

  $('#adminTableWrap')
    .querySelectorAll('[data-del-series]')
    .forEach((btn) =>
      btn.addEventListener('click', () => deleteAdminEntity('/series', Number(btn.dataset.delSeries), 'Сериал удалён')),
    );

  renderPagination('#adminPagination', res.meta, (p) => {
    state.adminPage = p;
    loadAdminView();
  });
}

function renderAdminGenres(res) {
  const rows = (res.data || [])
    .map(
      (g) => `
      <tr>
        <td>${g.id}</td>
        <td><strong>${escapeHtml(formatGenre(g.name))}</strong></td>
        <td>${escapeHtml(g.description || '—')}</td>
        <td>
          <div class="table-actions">
            <button type="button" class="btn btn-secondary btn-xs" data-edit-genre="${g.id}">Изм.</button>
            <button type="button" class="btn btn-danger btn-xs" data-del-genre="${g.id}">Удал.</button>
          </div>
        </td>
      </tr>
    `,
    )
    .join('');

  $('#adminTableWrap').innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Название</th><th>Описание</th><th>Действия</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4">Нет записей</td></tr>'}</tbody>
    </table>
  `;
  $('#adminPagination').innerHTML = '';

  $('#adminTableWrap')
    .querySelectorAll('[data-edit-genre]')
    .forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = res.data.find((g) => g.id === Number(btn.dataset.editGenre));
        openAdminGenreForm(item);
      }),
    );

  $('#adminTableWrap')
    .querySelectorAll('[data-del-genre]')
    .forEach((btn) =>
      btn.addEventListener('click', () => deleteAdminEntity('/genres', Number(btn.dataset.delGenre), 'Жанр удалён')),
    );
}

function renderAdminDirectors(res) {
  const rows = (res.data || [])
    .map(
      (d) => `
      <tr>
        <td>${d.id}</td>
        <td><strong>${escapeHtml(d.name)}</strong></td>
        <td>${escapeHtml(d.country || '—')}</td>
        <td>${d.birthYear ?? '—'}</td>
        <td>
          <div class="table-actions">
            <button type="button" class="btn btn-secondary btn-xs" data-edit-dir="${d.id}">Изм.</button>
            <button type="button" class="btn btn-danger btn-xs" data-del-dir="${d.id}">Удал.</button>
          </div>
        </td>
      </tr>
    `,
    )
    .join('');

  $('#adminTableWrap').innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Имя</th><th>Страна</th><th>Год рожд.</th><th>Действия</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5">Нет записей</td></tr>'}</tbody>
    </table>
  `;

  $('#adminTableWrap')
    .querySelectorAll('[data-edit-dir]')
    .forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = res.data.find((d) => d.id === Number(btn.dataset.editDir));
        openAdminDirectorForm(item);
      }),
    );

  $('#adminTableWrap')
    .querySelectorAll('[data-del-dir]')
    .forEach((btn) =>
      btn.addEventListener('click', () =>
        deleteAdminEntity('/directors', Number(btn.dataset.delDir), 'Режиссёр удалён'),
      ),
    );

  renderPagination('#adminPagination', res.meta, (p) => {
    state.adminPage = p;
    loadAdminView();
  });
}

function renderAdminUsers(res) {
  const rows = (res.data || [])
    .map((u) => {
      const isSelf = u.id === state.user?.id;
      const nextRole = u.role === 'admin' ? 'user' : 'admin';
      const nextRoleLabel = nextRole === 'admin' ? 'админом' : 'пользователем';

      return `
        <tr>
          <td>${u.id}</td>
          <td>${escapeHtml(u.email)}</td>
          <td>${escapeHtml(u.name)}</td>
          <td><span class="role-badge ${u.role === 'admin' ? '' : 'role-user'}">${escapeHtml(formatRole(u.role))}</span></td>
          <td>${formatDate(u.createdAt)}</td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-secondary btn-xs" data-toggle-role="${u.id}:${nextRole}" ${
                isSelf ? 'disabled title="Нельзя менять свою роль"' : ''
              }>
                Сделать ${nextRoleLabel}
              </button>
              <button type="button" class="btn btn-danger btn-xs" data-del-user="${u.id}" ${
                isSelf ? 'disabled title="Нельзя удалить себя"' : ''
              }>
                Удалить
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  $('#adminTableWrap').innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Email</th><th>Имя</th><th>Роль</th><th>Создан</th><th>Действия</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="6">Нет пользователей</td></tr>'}</tbody>
    </table>
  `;

  $('#adminTableWrap')
    .querySelectorAll('[data-toggle-role]')
    .forEach((btn) =>
      btn.addEventListener('click', async () => {
        const [id, role] = btn.dataset.toggleRole.split(':');
        try {
          await apiRequest(`/users/${id}/role`, { method: 'PATCH', body: { role } });
          showToast(`Роль пользователя #${id} изменена на ${role}`, 'success');
          loadAdminView();
        } catch (err) {
          showToast(formatErrorMessage(err), 'error');
        }
      }),
    );

  $('#adminTableWrap')
    .querySelectorAll('[data-del-user]')
    .forEach((btn) =>
      btn.addEventListener('click', () =>
        deleteAdminEntity('/users', Number(btn.dataset.delUser), 'Пользователь удалён'),
      ),
    );

  renderPagination('#adminPagination', res.meta, (p) => {
    state.adminPage = p;
    loadAdminView();
  });
}

async function deleteAdminEntity(basePath, id, successMsg) {
  if (!window.confirm(`Удалить запись #${id}?`)) return;
  try {
    await apiRequest(`${basePath}/${id}`, { method: 'DELETE' });
    showToast(successMsg, 'success');
    await loadReferenceData();
    if (state.tab === 'admin') {
      loadAdminView();
    } else {
      loadCatalog();
    }
  } catch (err) {
    showToast(formatErrorMessage(err), 'error');
  }
}

function openAdminMediaForm(type, existing = null) {
  const isFilm = type === 'films';
  const isEdit = Boolean(existing);
  const selectedGenreIds = new Set((existing?.genres || []).map((g) => g.id));

  $('#adminFormTitle').textContent = isEdit
    ? `Редактировать ${isFilm ? 'фильм' : 'сериал'}`
    : `Новый ${isFilm ? 'фильм' : 'сериал'}`;

  const directorOptions = state.directors
    .map(
      (d) =>
        `<option value="${d.id}" ${existing?.director?.id === d.id ? 'selected' : ''}>${escapeHtml(d.name)}</option>`,
    )
    .join('');

  const genreCheckboxes = state.genres
    .map(
      (g) => `
      <label class="checkbox-item">
        <input type="checkbox" name="genreIds" value="${g.id}" ${selectedGenreIds.has(g.id) ? 'checked' : ''} />
        <span>${escapeHtml(formatGenre(g.name))}</span>
      </label>
    `,
    )
    .join('');

  const mediaFieldsHtml = isFilm
    ? `
      <div class="form-row">
        <label class="field">
          <span>Год выпуска *</span>
          <input type="number" name="releaseYear" required min="1888" max="2035" value="${existing?.releaseYear ?? ''}" />
        </label>
        <label class="field">
          <span>Длительность (мин) *</span>
          <input type="number" name="durationMin" required min="1" max="600" value="${existing?.durationMin ?? ''}" />
        </label>
      </div>
    `
    : `
      <div class="form-row">
        <label class="field">
          <span>Год начала *</span>
          <input type="number" name="startYear" required min="1900" max="2035" value="${existing?.startYear ?? ''}" />
        </label>
        <label class="field">
          <span>Год окончания</span>
          <input type="number" name="endYear" min="1900" max="2035" value="${existing?.endYear ?? ''}" />
        </label>
      </div>
      <div class="form-row">
        <label class="field">
          <span>Сезонов *</span>
          <input type="number" name="seasonsCount" required min="1" max="100" value="${existing?.seasonsCount ?? 1}" />
        </label>
        <label class="field">
          <span>Серий</span>
          <input type="number" name="episodesCount" min="1" max="5000" value="${existing?.episodesCount ?? ''}" />
        </label>
        <label class="field">
          <span>Статус</span>
          <select name="status">
            <option value="ongoing" ${existing?.status === 'ongoing' ? 'selected' : ''}>Идёт</option>
            <option value="ended" ${existing?.status === 'ended' ? 'selected' : ''}>Завершён</option>
            <option value="cancelled" ${existing?.status === 'cancelled' ? 'selected' : ''}>Отменён</option>
          </select>
        </label>
      </div>
    `;

  const form = $('#adminForm');
  form.innerHTML = `
    <label class="field">
      <span>Название *</span>
      <input type="text" name="title" required maxlength="200" value="${escapeHtml(existing?.title ?? '')}" />
    </label>
    <label class="field">
      <span>Описание</span>
      <textarea name="description" maxlength="2000">${escapeHtml(existing?.description ?? '')}</textarea>
    </label>
    ${mediaFieldsHtml}
    <div class="form-row">
      <label class="field">
        <span>Режиссёр *</span>
        <select name="directorId" required>${directorOptions}</select>
      </label>
      <label class="field">
        <span>Ссылка на постер (http/https)</span>
        <input type="url" name="posterUrl" maxlength="500" value="${escapeHtml(existing?.posterUrl ?? '')}" placeholder="https://..." />
      </label>
    </div>
    <div class="field">
      <span>Жанры (до 10)</span>
      <div class="checkbox-grid">${genreCheckboxes}</div>
    </div>
    <div class="form-error hidden" id="adminFormError"></div>
    <button type="submit" class="btn btn-primary btn-block">${isEdit ? 'Сохранить изменения' : 'Создать'}</button>
  `;

  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const genreIds = fd.getAll('genreIds').map(Number);

    const body = {
      title: fd.get('title').trim(),
      description: nullableTrimmed(fd.get('description')),
      posterUrl: nullableTrimmed(fd.get('posterUrl')),
      directorId: Number(fd.get('directorId')),
      genreIds,
    };

    if (isFilm) {
      body.releaseYear = Number(fd.get('releaseYear'));
      body.durationMin = Number(fd.get('durationMin'));
    } else {
      body.startYear = Number(fd.get('startYear'));
      body.endYear = nullableInt(fd.get('endYear'));
      body.seasonsCount = Number(fd.get('seasonsCount'));
      body.episodesCount = nullableInt(fd.get('episodesCount'));
      body.status = fd.get('status');
    }

    await submitAdminForm(isEdit ? `/${type}/${existing.id}` : `/${type}`, isEdit ? 'PATCH' : 'POST', body);
  };

  openModal('adminFormModal');
}

function openAdminGenreForm(existing = null) {
  const isEdit = Boolean(existing);
  $('#adminFormTitle').textContent = isEdit ? 'Редактировать жанр' : 'Новый жанр';

  const form = $('#adminForm');
  form.innerHTML = `
    <label class="field">
      <span>Название *</span>
      <input type="text" name="name" required minlength="2" maxlength="40" value="${escapeHtml(existing?.name ?? '')}" />
    </label>
    <label class="field">
      <span>Описание</span>
      <textarea name="description" maxlength="300">${escapeHtml(existing?.description ?? '')}</textarea>
    </label>
    <div class="form-error hidden" id="adminFormError"></div>
    <button type="submit" class="btn btn-primary btn-block">${isEdit ? 'Сохранить' : 'Создать'}</button>
  `;

  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const body = {
      name: fd.get('name').trim(),
      description: nullableTrimmed(fd.get('description')),
    };
    await submitAdminForm(isEdit ? `/genres/${existing.id}` : '/genres', isEdit ? 'PATCH' : 'POST', body);
  };

  openModal('adminFormModal');
}

function openAdminDirectorForm(existing = null) {
  const isEdit = Boolean(existing);
  $('#adminFormTitle').textContent = isEdit ? 'Редактировать режиссёра' : 'Новый режиссёр';

  const form = $('#adminForm');
  form.innerHTML = `
    <label class="field">
      <span>Имя *</span>
      <input type="text" name="name" required minlength="2" maxlength="100" value="${escapeHtml(existing?.name ?? '')}" />
    </label>
    <div class="form-row">
      <label class="field">
        <span>Страна</span>
        <input type="text" name="country" maxlength="60" value="${escapeHtml(existing?.country ?? '')}" />
      </label>
      <label class="field">
        <span>Год рождения</span>
        <input type="number" name="birthYear" min="1850" max="${new Date().getFullYear()}" value="${existing?.birthYear ?? ''}" />
      </label>
    </div>
    <div class="form-error hidden" id="adminFormError"></div>
    <button type="submit" class="btn btn-primary btn-block">${isEdit ? 'Сохранить' : 'Создать'}</button>
  `;

  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const body = {
      name: fd.get('name').trim(),
      country: nullableTrimmed(fd.get('country')),
      birthYear: nullableInt(fd.get('birthYear')),
    };
    await submitAdminForm(
      isEdit ? `/directors/${existing.id}` : '/directors',
      isEdit ? 'PATCH' : 'POST',
      body,
    );
  };

  openModal('adminFormModal');
}

async function submitAdminForm(path, method, body) {
  const errBox = $('#adminFormError');
  errBox.classList.add('hidden');

  try {
    await apiRequest(path, { method, body });
    closeModal('adminFormModal');
    showToast(method === 'POST' ? 'Запись создана' : 'Изменения сохранены', 'success');
    await loadReferenceData();
    if (state.tab === 'admin') {
      loadAdminView();
    } else {
      loadCatalog();
    }
  } catch (err) {
    errBox.textContent = formatErrorMessage(err);
    errBox.classList.remove('hidden');
  }
}

// ============================================================================
// Event Wiring & Bootstrap
// ============================================================================

function bindGlobalEvents() {
  $$('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('[data-nav="films"]').addEventListener('click', (e) => {
    e.preventDefault();
    switchTab('films');
  });

  $('#catalogFilters').addEventListener('submit', (e) => {
    e.preventDefault();
    state.catalogPage = 1;
    loadCatalog();
  });

  $('#btnResetFilters').addEventListener('click', () => {
    $('#catalogFilters').reset();
    $('#filterSortBy').value = 'createdAt';
    $('#filterOrder').value = 'desc';
    state.catalogPage = 1;
    loadCatalog();
  });

  $('#btnQuickAddMedia').addEventListener('click', () => {
    openAdminMediaForm(state.tab === 'series' ? 'series' : 'films');
  });

  $('#directorsFilterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.directorsPage = 1;
    loadDirectors();
  });

  $('#btnResetDirectors').addEventListener('click', () => {
    $('#directorsSearch').value = '';
    state.directorsPage = 1;
    loadDirectors();
  });

  $$('#adminSubtabs .subtab').forEach((btn) => {
    btn.addEventListener('click', () => switchAdminTab(btn.dataset.adminTab));
  });

  $('#btnAdminUsersFilter').addEventListener('click', () => {
    state.adminPage = 1;
    loadAdminView();
  });

  $('#btnAdminCreate').addEventListener('click', () => {
    if (state.adminTab === 'films') openAdminMediaForm('films');
    else if (state.adminTab === 'series') openAdminMediaForm('series');
    else if (state.adminTab === 'genres') openAdminGenreForm();
    else if (state.adminTab === 'directors') openAdminDirectorForm();
  });

  $$('[data-auth-mode]').forEach((btn) => {
    btn.addEventListener('click', () => openAuthModal(btn.dataset.authMode));
  });

  $('#btnFillDemoUser').addEventListener('click', () => {
    $('#authEmail').value = 'user@example.com';
    $('#authPassword').value = 'User12345!';
  });

  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = $('#authFormError');
    errBox.classList.add('hidden');

    const email = $('#authEmail').value.trim();
    const password = $('#authPassword').value;
    const name = $('#authName').value.trim();

    try {
      if (state.authMode === 'register') {
        await apiRequest('/auth/register', {
          method: 'POST',
          body: { email, name, password },
          auth: false,
        });
        showToast('Регистрация успешна! Выполняем вход...', 'success');
      }

      const loginRes = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email, password },
        auth: false,
      });

      setStoredToken(loginRes.data.accessToken);
      state.user = loginRes.data.user;
      await refreshMyRatingsIndex();
      closeModal('authModal');
      $('#authForm').reset();
      renderAuthBar();
      showToast(`Добро пожаловать, ${state.user.name}!`, 'success');
    } catch (err) {
      errBox.textContent = formatErrorMessage(err);
      errBox.classList.remove('hidden');
    }
  });

  $$('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  $$('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        backdrop.classList.add('hidden');
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $$('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
    }
  });
}

async function init() {
  bindGlobalEvents();
  await Promise.all([restoreSession(), loadReferenceData()]);
  renderAuthBar();
  configureCatalogFilters('films');
  await loadCatalog();
}

init();
