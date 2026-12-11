import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';

async function list() {
  return prisma.genre.findMany({
    orderBy: { name: 'asc' },
  });
}

async function getById(id) {
  const genre = await prisma.genre.findUnique({
    where: { id },
  });

  if (!genre) {
    throw AppError.notFound(`Genre with id ${id} not found`);
  }

  return genre;
}

async function ensureNameAvailable(name, excludeId = undefined) {
  const existing = await prisma.genre.findUnique({
    where: { name },
    select: { id: true },
  });

  if (existing && existing.id !== excludeId) {
    throw AppError.conflict('Genre with this name already exists');
  }
}

async function create({ name, description }) {
  await ensureNameAvailable(name);

  return prisma.genre.create({
    data: {
      name,
      description: description ?? null,
    },
  });
}

async function update(id, data) {
  await getById(id);

  if (data.name !== undefined) {
    await ensureNameAvailable(data.name, id);
  }

  return prisma.genre.update({
    where: { id },
    data,
  });
}

async function remove(id) {
  await getById(id);

  await prisma.genre.delete({
    where: { id },
  });

  return { id, deleted: true };
}

export const genresService = {
  list,
  getById,
  create,
  update,
  remove,
};
