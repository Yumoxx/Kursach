import { genresService } from '../services/genres.service.js';

async function list(req, res) {
  const genres = await genresService.list();
  res.status(200).json({ data: genres });
}

async function getById(req, res) {
  const genre = await genresService.getById(req.validated.params.id);
  res.status(200).json({ data: genre });
}

async function create(req, res) {
  const genre = await genresService.create(req.validated.body);
  res.status(201).json({ data: genre });
}

async function update(req, res) {
  const genre = await genresService.update(req.validated.params.id, req.validated.body);
  res.status(200).json({ data: genre });
}

async function remove(req, res) {
  const result = await genresService.remove(req.validated.params.id);
  res.status(200).json({ data: result });
}

export const genresController = {
  list,
  getById,
  create,
  update,
  remove,
};
