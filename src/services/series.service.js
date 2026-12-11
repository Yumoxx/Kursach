import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import {
  toPublicRatingWithUser,
  toRatingStats,
  toSeriesDetails,
  toSeriesListItem,
} from '../utils/mappers.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { validateDirectorAndGenres } from './films.service.js';

const SERIES_INCLUDE = {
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

async function getSeriesRatingStats(seriesId) {
  const aggregate = await prisma.rating.aggregate({
    _avg: { score: true },
    _count: { _all: true },
    where: { seriesId },
  });

  return toRatingStats(aggregate);
}

function buildSeriesWhere(query) {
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
  if (query.status !== undefined) {
    where.status = query.status;
  }
  if (query.year !== undefined) {
    where.startYear = { lte: query.year };
    where.OR = [
      { endYear: { gte: query.year } },
      { endYear: null },
    ];
  }

  return where;
}

async function ensureTitleStartYearAvailable(title, startYear, excludeId = undefined) {
  const existing = await prisma.series.findUnique({
    where: {
      title_startYear: { title, startYear },
    },
    select: { id: true },
  });

  if (existing && existing.id !== excludeId) {
    throw AppError.conflict('A series with this title and startYear already exists');
  }
}

async function list(query) {
  const { page, limit, skip, take } = parsePagination(query);
  const where = buildSeriesWhere(query);
  const orderBy = { [query.sortBy]: query.order };

  const [seriesList, total] = await Promise.all([
    prisma.series.findMany({
      where,
      skip,
      take,
      orderBy,
      include: SERIES_INCLUDE,
    }),
    prisma.series.count({ where }),
  ]);

  return {
    data: seriesList.map(toSeriesListItem),
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

async function getById(id) {
  const series = await prisma.series.findUnique({
    where: { id },
    include: SERIES_INCLUDE,
  });

  if (!series) {
    throw AppError.notFound(`Series with id ${id} not found`);
  }

  const ratingStats = await getSeriesRatingStats(id);
  return toSeriesDetails(series, ratingStats);
}

async function create({
  title,
  description,
  startYear,
  endYear,
  seasonsCount,
  episodesCount,
  status,
  posterUrl,
  directorId,
  genreIds,
}) {
  await validateDirectorAndGenres({ directorId, genreIds });
  await ensureTitleStartYearAvailable(title, startYear);

  const series = await prisma.series.create({
    data: {
      title,
      description: description ?? null,
      startYear,
      endYear: endYear ?? null,
      seasonsCount,
      episodesCount: episodesCount ?? null,
      status,
      posterUrl: posterUrl ?? null,
      directorId,
      genres: {
        create: genreIds.map((genreId) => ({ genreId })),
      },
    },
    include: SERIES_INCLUDE,
  });

  return toSeriesDetails(series, { average: null, count: 0 });
}

async function update(id, data) {
  const existing = await prisma.series.findUnique({
    where: { id },
    select: { id: true, title: true, startYear: true, endYear: true },
  });

  if (!existing) {
    throw AppError.notFound(`Series with id ${id} not found`);
  }

  const nextStartYear = data.startYear ?? existing.startYear;
  const nextEndYear = data.endYear === undefined ? existing.endYear : data.endYear;
  if (nextEndYear !== null && nextEndYear < nextStartYear) {
    throw AppError.badRequest('Request validation failed', 'VALIDATION_ERROR', [
      { field: 'endYear', message: 'endYear must be greater than or equal to startYear' },
    ]);
  }

  await validateDirectorAndGenres({
    directorId: data.directorId,
    genreIds: data.genreIds,
  });

  if (data.title !== undefined || data.startYear !== undefined) {
    const nextTitle = data.title ?? existing.title;
    await ensureTitleStartYearAvailable(nextTitle, nextStartYear, id);
  }

  const { genreIds, ...scalarFields } = data;
  const updateData = { ...scalarFields };

  if (genreIds !== undefined) {
    updateData.genres = {
      deleteMany: {},
      create: genreIds.map((genreId) => ({ genreId })),
    };
  }

  const [updatedSeries, ratingStats] = await Promise.all([
    prisma.series.update({
      where: { id },
      data: updateData,
      include: SERIES_INCLUDE,
    }),
    getSeriesRatingStats(id),
  ]);

  return toSeriesDetails(updatedSeries, ratingStats);
}

async function remove(id) {
  const existing = await prisma.series.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound(`Series with id ${id} not found`);
  }

  await prisma.series.delete({
    where: { id },
  });

  return { id, deleted: true };
}

async function listRatings(seriesId, query) {
  const series = await prisma.series.findUnique({
    where: { id: seriesId },
    select: { id: true },
  });

  if (!series) {
    throw AppError.notFound(`Series with id ${seriesId} not found`);
  }

  const { page, limit, skip, take } = parsePagination(query);

  const [ratings, total] = await Promise.all([
    prisma.rating.findMany({
      where: { seriesId },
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
    prisma.rating.count({ where: { seriesId } }),
  ]);

  return {
    data: ratings.map(toPublicRatingWithUser),
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export const seriesService = {
  list,
  getById,
  create,
  update,
  remove,
  listRatings,
};
