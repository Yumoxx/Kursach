import { filmsService } from '../services/films.service.js';

async function list(req, res) {
  const result = await filmsService.list(req.validated.query);
  res.status(200).json(result);
}

async function getById(req, res) {
  const film = await filmsService.getById(req.validated.params.id);
  res.status(200).json({ data: film });
}

async function create(req, res) {
  const film = await filmsService.create(req.validated.body);
  res.status(201).json({ data: film });
}

async function update(req, res) {
  const film = await filmsService.update(req.validated.params.id, req.validated.body);
  res.status(200).json({ data: film });
}

async function remove(req, res) {
  const result = await filmsService.remove(req.validated.params.id);
  res.status(200).json({ data: result });
}

async function listRatings(req, res) {
  const result = await filmsService.listRatings(req.validated.params.id, req.validated.query);
  res.status(200).json(result);
}

export const filmsController = {
  list,
  getById,
  create,
  update,
  remove,
  listRatings,
};
