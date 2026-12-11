import { Router } from 'express';
import authRoutes from './auth.routes.js';
import directorsRoutes from './directors.routes.js';
import filmsRoutes from './films.routes.js';
import genresRoutes from './genres.routes.js';
import ratingsRoutes from './ratings.routes.js';
import seriesRoutes from './series.routes.js';
import usersRoutes from './users.routes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.status(200).json({ data: { status: 'ok' } });
});

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/films', filmsRoutes);
router.use('/series', seriesRoutes);
router.use('/genres', genresRoutes);
router.use('/directors', directorsRoutes);
router.use('/ratings', ratingsRoutes);

export default router;
