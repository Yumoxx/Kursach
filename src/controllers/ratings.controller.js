import { ratingsService } from '../services/ratings.service.js';

async function create(req, res) {
  const rating = await ratingsService.create(req.user.id, req.validated.body);
  res.status(201).json({ data: rating });
}

async function listMy(req, res) {
  const result = await ratingsService.listMy(req.user.id, req.validated.query);
  res.status(200).json(result);
}

async function update(req, res) {
  const rating = await ratingsService.update(
    req.validated.params.id,
    req.user.id,
    req.validated.body,
  );
  res.status(200).json({ data: rating });
}

async function remove(req, res) {
  const result = await ratingsService.remove(req.validated.params.id, req.user);
  res.status(200).json({ data: result });
}

export const ratingsController = {
  create,
  listMy,
  update,
  remove,
};
