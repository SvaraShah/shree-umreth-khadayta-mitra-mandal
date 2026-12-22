import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';

let server;

const startServer = async () => {
  await connectDatabase();

  server = app.listen(env.port, () => {
    console.info(
      `[Server] Listening on http://localhost:${env.port} (${env.nodeEnv})`
    );
  });
};

const gracefulShutdown = async (signal) => {
  console.info(`[Server] ${signal} received. Shutting down gracefully...`);

  if (server) {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  } else {
    await disconnectDatabase();
    process.exit(0);
  }
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled Rejection:', reason);
});

startServer();
