function mapGenres(genres) {
  return genres.map((item) => ({
    id: item.genre.id,
    name: item.genre.name,
  }));
}

export function toPublicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export function toLoginUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

export function toRatingStats(aggregate) {
  const count = aggregate._count._all;
  const rawAvg = aggregate._avg.score;
  const average = count > 0 && rawAvg !== null ? Number(rawAvg.toFixed(2)) : null;

  return { average, count };
}

export function toFilmListItem(film) {
  return {
    id: film.id,
    title: film.title,
    description: film.description,
    releaseYear: film.releaseYear,
    durationMin: film.durationMin,
    posterUrl: film.posterUrl,
    director: film.director,
    genres: mapGenres(film.genres),
    createdAt: film.createdAt,
    updatedAt: film.updatedAt,
  };
}

export function toFilmDetails(film, ratingStats) {
  return {
    ...toFilmListItem(film),
    ratingStats,
  };
}

export function toSeriesListItem(series) {
  return {
    id: series.id,
    title: series.title,
    description: series.description,
    startYear: series.startYear,
    endYear: series.endYear,
    seasonsCount: series.seasonsCount,
    episodesCount: series.episodesCount,
    status: series.status,
    posterUrl: series.posterUrl,
    director: series.director,
    genres: mapGenres(series.genres),
    createdAt: series.createdAt,
    updatedAt: series.updatedAt,
  };
}

export function toSeriesDetails(series, ratingStats) {
  return {
    ...toSeriesListItem(series),
    ratingStats,
  };
}

export function toPublicRatingWithUser(rating) {
  return {
    id: rating.id,
    score: rating.score,
    comment: rating.comment,
    createdAt: rating.createdAt,
    user: {
      id: rating.user.id,
      name: rating.user.name,
    },
  };
}
