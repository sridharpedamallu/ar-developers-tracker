import app from './app';
import { env } from './config/env';
import { sequelize } from './database/connection';

async function bootstrap() {
  await sequelize.authenticate();
  const server = app.listen(env.PORT, () => {
    console.log(`AR Developers Tracker API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} received — closing HTTP server and MySQL pool...`);
    server.close(async () => {
      await sequelize.close();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});