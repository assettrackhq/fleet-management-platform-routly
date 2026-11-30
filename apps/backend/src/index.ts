import 'dotenv/config';
import { config, getConfig } from './config/env.js';

async function main() {
  getConfig();
  const { buildApp } = await import('./app.js');
  const app = await buildApp({
    logger: true,
  });

  const port = config.PORT;
  const host = config.HOST;

  try {
    await app.listen({ port, host });
    app.log.info(`Server running at http://${host}:${port}`);
    app.log.info(`API docs at http://${host}:${port}/docs`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }

  // Graceful shutdown
  const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM'];
  for (const signal of signals) {
    process.on(signal, async () => {
      app.log.info(`Received ${signal}, shutting down gracefully...`);
      try {
        await app.close();
        process.exit(0);
      } catch (err) {
        app.log.error(err);
        process.exit(1);
      }
    });
  }
}

main().catch((err) => {
  process.stderr.write(
    `${JSON.stringify({ level: 'fatal', msg: 'startup failed', err: String(err) })}\n`
  );
  process.exit(1);
});
