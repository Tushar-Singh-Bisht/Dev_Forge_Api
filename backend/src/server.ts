import { loadConfig } from './config/env';
import { buildApplicationContainer } from './container';

async function start(): Promise<void> {
  const config = loadConfig();
  const container = await buildApplicationContainer(config);

  const server = container.app.listen(config.PORT, () => {
    container.logger.info('server_started', {
      port: config.PORT,
      env: config.NODE_ENV,
      dbDialect: container.db.dialect,
    });
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    container.logger.info('shutdown_initiated', { signal });

    server.close(async () => {
      try {
        await container.close();
        container.logger.info('shutdown_complete');
        process.exit(0);
      } catch (err) {
        container.logger.error('shutdown_error', {
          error: err instanceof Error ? err.message : String(err),
        });
        process.exit(1);
      }
    });

    setTimeout(() => {
      container.logger.error('shutdown_forced_timeout');
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
