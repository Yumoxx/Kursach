import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import apiRoutes from './routes/index.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

const app = express();

app.use(express.json({ limit: '100kb' })); //разбирает JSON-тело запроса;
app.use(express.static(publicDir)); //отдаёт файлы фронтенда из public/
app.use('/api', apiRoutes); //направляет запрос в маршруты
app.use(notFound); // отвечает 404, если ни один маршрут не подошёл;
app.use(errorHandler); //ловит все ошибки

export default app;
