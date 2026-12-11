import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import {
  toFilmDetails,
  toFilmListItem,
  toPublicRatingWithUser,
  toRatingStats,
} from '../utils/mappers.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const FILM_INCLUDE = {
  director: {
    select: {
      id: true,
      name: true,
    },
  },
  genres: {
    include: {
      genre: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: {
      genreId: 'asc',
    },
  },
};

export async function validateDirectorAndGenres({ directorId, genreIds }) {
  const details = [];

  if (directorId !== undefined) {
    const director = await prisma.director.findUnique({
      where: { id: directorId },
      select: { id: true },
    });
    if (!director) {
      details.push({
        field: 'directorId',
        message: `Director with id ${directorId} does not exist`,
      });
    }
  }

  if (genreIds !== undefined && genreIds.length > 0) {
    const foundGenres = await prisma.genre.findMany({
      where: { id: { in: genreIds } },
      select: { id: true },
    });
    const foundIds = new Set(foundGenres.map((g) => g.id));
    const missingIds = genreIds.filter((id) => !foundIds.has(id));

    if (missingIds.length > 0) {
      details.push({
        field: 'genreIds',
        message: `Genres with ids [${missingIds.join(', ')}] do not exist`,
      });
    }
  }

  if (details.length > 0) {
    throw AppError.badRequest('Referenced records not found', 'INVALID_REFERENCE', details);
  }
}

async function getFilmRatingStats(filmId) {
  const aggregate = await prisma.rating.aggregate({
    _avg: { score: true },
    _count: { _all: true },
    where: { filmId },
  });

  return toRatingStats(aggregate);
}

function buildFilmsWhere(query) {
  const where = {};

  if (query.search) {
    where.title = { contains: query.search, mode: 'insensitive' };
  }
  if (query.genreId !== undefined) {
    where.genres = { some: { genreId: query.genreId } };
  }
  if (query.directorId !== undefined) {
    where.directorId = query.directorId;
  }

  if (query.year !== undefined) {
    where.releaseYear = query.year;
  } else if (query.yearFrom !== undefined || query.yearTo !== undefined) {
    where.releaseYear = {};
    if (query.yearFrom !== undefined) {
      where.releaseYear.gte = query.yearFrom;
    }
    if (query.yearTo !== undefined) {
      where.releaseYear.lte = query.yearTo;
    }
  }

  return where;
}

async function ensureTitleYearAvailable(title, releaseYear, excludeId = undefined) {
  const existing = await prisma.film.findUnique({
    where: {
      title_releaseYear: { title, releaseYear },
    },
    select: { id: true },
  });

  if (existing && existing.id !== excludeId) {
    throw AppError.conflict('A film with this title and releaseYear already exists');
  }
}

async function list(query) {
  const { page, limit, skip, take } = parsePagination(query);
  const where = buildFilmsWhere(query);
  const orderBy = { [query.sortBy]: query.order };

  const [films, total] = await Promise.all([
    prisma.film.findMany({
      where,
      skip,
      take,
      orderBy,
      include: FILM_INCLUDE,
    }),
    prisma.film.count({ where }),
  ]);

  return {
    data: films.map(toFilmListItem),
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

async function getById(id) {
  const film = await prisma.film.findUnique({
    where: { id },
    include: FILM_INCLUDE,
  });

  if (!film) {
    throw AppError.notFound(`Film with id ${id} not found`);
  }

  const ratingStats = await getFilmRatingStats(id);
  return toFilmDetails(film, ratingStats);
}

async function create({ title, description, releaseYear, durationMin, posterUrl, directorId, genreIds }) {
  await validateDirectorAndGenres({ directorId, genreIds });
  await ensureTitleYearAvailable(title, releaseYear);

  const film = await prisma.film.create({
    data: {
      title,
      description: description ?? null,
      releaseYear,
      durationMin,
      posterUrl: posterUrl ?? null,
      directorId,
      genres: {
        create: genreIds.map((genreId) => ({ genreId })),
      },
    },
    include: FILM_INCLUDE,
  });

  return toFilmDetails(film, { average: null, count: 0 });
}

async function update(id, data) {
  const existing = await prisma.film.findUnique({
    where: { id },
    select: { id: true, title: true, releaseYear: true },
  });

  if (!existing) {
    throw AppError.notFound(`Film with id ${id} not found`);
  }

  await validateDirectorAndGenres({
    directorId: data.directorId,
    genreIds: data.genreIds,
  });

  if (data.title !== undefined || data.releaseYear !== undefined) {
    const nextTitle = data.title ?? existing.title;
    const nextReleaseYear = data.releaseYear ?? existing.releaseYear;
    await ensureTitleYearAvailable(nextTitle, nextReleaseYear, id);
  }

  const { genreIds, ...scalarFields } = data;
  const updateData = { ...scalarFields };

  if (genreIds !== undefined) {
    updateData.genres = {
      deleteMany: {},
      create: genreIds.map((genreId) => ({ genreId })),
    };
  }

  const [updatedFilm, ratingStats] = await Promise.all([
    prisma.film.update({
      where: { id },
      data: updateData,
      include: FILM_INCLUDE,
    }),
    getFilmRatingStats(id),
  ]);

  return toFilmDetails(updatedFilm, ratingStats);
}

async function remove(id) {
  const existing = await prisma.film.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound(`Film with id ${id} not found`);
  }

  await prisma.film.delete({
    where: { id },
  });

  return { id, deleted: true };
}

async function listRatings(filmId, query) {
  const film = await prisma.film.findUnique({
    where: { id: filmId },
    select: { id: true },
  });

  if (!film) {
    throw AppError.notFound(`Film with id ${filmId} not found`);
  }

  const { page, limit, skip, take } = parsePagination(query);

  const [ratings, total] = await Promise.all([
    prisma.rating.findMany({
      where: { filmId },
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        score: true,
        comment: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    }),
    prisma.rating.count({ where: { filmId } }),
  ]);

  return {
    data: ratings.map(toPublicRatingWithUser),
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export const filmsService = {
  list,
  getById,
  create,
  update,
  remove,
  listRatings,
};
