import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { toPublicUser } from '../utils/mappers.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  createdAt: true,
};

async function list(query) {
  const { page, limit, skip, take } = parsePagination(query);
  const where = {};

  if (query.role !== undefined) {
    where.role = query.role;
  }

  if (query.search) {
    where.OR = [
      { email: { contains: query.search, mode: 'insensitive' } },
      { name: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take,
      orderBy: { id: 'asc' },
      select: PUBLIC_USER_SELECT,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    data: users.map(toPublicUser),
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

async function updateRole(targetUserId, currentUserId, role) {
  if (targetUserId === currentUserId) {
    throw AppError.forbidden('You cannot change your own role', 'CANNOT_MODIFY_SELF');
  }

  const existing = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound(`User with id ${targetUserId} not found`);
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { role },
    select: PUBLIC_USER_SELECT,
  });

  return toPublicUser(updated);
}

async function remove(targetUserId, currentUserId) {
  if (targetUserId === currentUserId) {
    throw AppError.forbidden('You cannot delete your own account', 'CANNOT_MODIFY_SELF');
  }

  const existing = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound(`User with id ${targetUserId} not found`);
  }

  await prisma.user.delete({
    where: { id: targetUserId },
  });

  return { id: targetUserId, deleted: true };
}

export const usersService = {
  list,
  updateRole,
  remove,
};
