import { directorsService } from '../services/directors.service.js';

async function list(req, res) {
  const result = await directorsService.list(req.validated.query);
  res.status(200).json(result);
}

async function getById(req, res) {
  const director = await directorsService.getById(req.validated.params.id);
  res.status(200).json({ data: director });
}

async function getFilms(req, res) {
  const director = await directorsService.getFilmsByDirectorId(req.validated.params.id);
  res.status(200).json({ data: director });
}

async function create(req, res) {
  const director = await directorsService.create(req.validated.body);
  res.status(201).json({ data: director });
}

async function update(req, res) {
  const director = await directorsService.update(req.validated.params.id, req.validated.body);
  res.status(200).json({ data: director });
}

async function remove(req, res) {
  const result = await directorsService.remove(req.validated.params.id);
  res.status(200).json({ data: result });
}

export const directorsController = {
  list,
  getById,
  getFilms,
  create,
  update,
  remove,
};
