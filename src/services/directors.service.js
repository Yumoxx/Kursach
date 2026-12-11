import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

async function list(query) {
  const { page, limit, skip, take } = parsePagination(query);
  const where = query.search
    ? { name: { contains: query.search, mode: 'insensitive' } }
    : {};

  const [directors, total] = await Promise.all([
    prisma.director.findMany({
      where,
      skip,
      take,
      orderBy: { id: 'asc' },
    }),
    prisma.director.count({ where }),
  ]);

  return {
    data: directors,
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

async function getById(id) {
  const director = await prisma.director.findUnique({
    where: { id },
    include: {
      _count: {
        select: { films: true, series: true },
      },
    },
  });

  if (!director) {
    throw AppError.notFound(`Director with id ${id} not found`);
  }

  const { _count, ...rest } = director;
  return {
    ...rest,
    filmsCount: _count.films,
    seriesCount: _count.series,
  };
}

async function getFilmsByDirectorId(id) {
  const director = await prisma.director.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      country: true,
      birthYear: true,
      films: {
        select: {
          id: true,
          title: true,
          releaseYear: true,
          durationMin: true,
        },
        orderBy: { id: 'asc' },
      },
    },
  });

  if (!director) {
    throw AppError.notFound(`Director with id ${id} not found`);
  }

  return director;
}

async function create({ name, country, birthYear }) {
  return prisma.director.create({
    data: {
      name,
      country: country ?? null,
      birthYear: birthYear ?? null,
    },
  });
}

async function update(id, data) {
  const existing = await prisma.director.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound(`Director with id ${id} not found`);
  }

  return prisma.director.update({
    where: { id },
    data,
  });
}

async function remove(id) {
  const director = await prisma.director.findUnique({
    where: { id },
    include: {
      _count: {
        select: { films: true, series: true },
      },
    },
  });

  if (!director) {
    throw AppError.notFound(`Director with id ${id} not found`);
  }

  if (director._count.films > 0 || director._count.series > 0) {
    throw AppError.conflict('Director has films or series and cannot be deleted', 'RESOURCE_IN_USE');
  }

  await prisma.director.delete({
    where: { id },
  });

  return { id, deleted: true };
}

export const directorsService = {
  list,
  getById,
  getFilmsByDirectorId,
  create,
  update,
  remove,
};
