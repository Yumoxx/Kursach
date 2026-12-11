import { seriesService } from '../services/series.service.js';

async function list(req, res) {
  const result = await seriesService.list(req.validated.query);
  res.status(200).json(result);
}

async function getById(req, res) {
  const series = await seriesService.getById(req.validated.params.id);
  res.status(200).json({ data: series });
}

async function create(req, res) {
  const series = await seriesService.create(req.validated.body);
  res.status(201).json({ data: series });
}

async function update(req, res) {
  const series = await seriesService.update(req.validated.params.id, req.validated.body);
  res.status(200).json({ data: series });
}

async function remove(req, res) {
  const result = await seriesService.remove(req.validated.params.id);
  res.status(200).json({ data: result });
}

async function listRatings(req, res) {
  const result = await seriesService.listRatings(req.validated.params.id, req.validated.query);
  res.status(200).json(result);
}

export const seriesController = {
  list,
  getById,
  create,
  update,
  remove,
  listRatings,
};
