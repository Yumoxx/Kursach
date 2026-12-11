import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import app from './app.js';

const server = app.listen(env.PORT, () => {
  console.log(`Server listening on port ${env.PORT} (${env.NODE_ENV})`);
});

function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully...`);
  server.close(async (err) => {
    try {
      await prisma.$disconnect();
    } catch (disconnectErr) {
      console.error('Error disconnecting Prisma:', disconnectErr);
    }

    if (err) {
      console.error('Error during server shutdown:', err);
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
