import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

async function create(userId, { score, comment, filmId, seriesId }) {
  const hasFilm = filmId !== undefined;
  const hasSeries = seriesId !== undefined;

  if (hasFilm === hasSeries) {
    throw AppError.badRequest('Exactly one of filmId or seriesId must be provided');
  }

  if (hasFilm) {
    const film = await prisma.film.findUnique({
      where: { id: filmId },
      select: { id: true },
    });
    if (!film) {
      throw AppError.notFound(`Film with id ${filmId} not found`);
    }

    const existing = await prisma.rating.findUnique({
      where: {
        userId_filmId: { userId, filmId },
      },
      select: { id: true },
    });
    if (existing) {
      throw AppError.conflict('You have already rated this film');
    }
  }

  if (hasSeries) {
    const series = await prisma.series.findUnique({
      where: { id: seriesId },
      select: { id: true },
    });
    if (!series) {
      throw AppError.notFound(`Series with id ${seriesId} not found`);
    }

    const existing = await prisma.rating.findUnique({
      where: {
        userId_seriesId: { userId, seriesId },
      },
      select: { id: true },
    });
    if (existing) {
      throw AppError.conflict('You have already rated this series');
    }
  }

  return prisma.rating.create({
    data: {
      score,
      comment: comment ?? null,
      userId,
      filmId: filmId ?? null,
      seriesId: seriesId ?? null,
    },
  });
}

async function listMy(userId, query) {
  const { page, limit, skip, take } = parsePagination(query);

  const [ratings, total] = await Promise.all([
    prisma.rating.findMany({
      where: { userId },
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        score: true,
        comment: true,
        createdAt: true,
        updatedAt: true,
        film: {
          select: {
            id: true,
            title: true,
          },
        },
        series: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    }),
    prisma.rating.count({ where: { userId } }),
  ]);

  return {
    data: ratings,
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

async function update(ratingId, currentUserId, data) {
  const rating = await prisma.rating.findUnique({
    where: { id: ratingId },
  });

  if (!rating) {
    throw AppError.notFound(`Rating with id ${ratingId} not found`);
  }

  if (rating.userId !== currentUserId) {
    throw AppError.forbidden('You can only edit your own ratings');
  }

  return prisma.rating.update({
    where: { id: ratingId },
    data,
  });
}

async function remove(ratingId, currentUser) {
  const rating = await prisma.rating.findUnique({
    where: { id: ratingId },
    select: { id: true, userId: true },
  });

  if (!rating) {
    throw AppError.notFound(`Rating with id ${ratingId} not found`);
  }

  if (rating.userId !== currentUser.id && currentUser.role !== 'admin') {
    throw AppError.forbidden('You do not have permission to delete this rating');
  }

  await prisma.rating.delete({
    where: { id: ratingId },
  });

  return { id: ratingId, deleted: true };
}

export const ratingsService = {
  create,
  listMy,
  update,
  remove,
};
