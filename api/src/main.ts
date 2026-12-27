import 'dotenv/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { getApiPort } from './app.config.js';
import { createApiApplication } from './application.js';
import { publishDevelopmentPort } from './common/development-port.js';
import { safeErrorFields, serverLogs } from './common/logging/structured-logger.js';

async function bootstrap() {
  let app: NestExpressApplication | undefined;
  try {
    app = await createApiApplication();
    const port = getApiPort();
    for (const signal of ['SIGTERM', 'SIGINT'] as const) {
      process.once(signal, () => serverLogs.info('server.stopping', { signal }));
    }
    app.enableShutdownHooks(['SIGTERM', 'SIGINT']);
    app.getHttpServer().once('close', () => serverLogs.info('server.stopped'));
    const server = port === 0 ? await app.listen(0, '127.0.0.1') : await app.listen(port);
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected a TCP address');
    if (process.env.NODE_ENV !== 'production') publishDevelopmentPort(server, address.port);
    serverLogs.info('server.started', { port: address.port });
  } catch (error) {
    serverLogs.failure('server.start_failed', safeErrorFields(error));
    if (app) {
      try { await app.close(); }
      catch (closeError) { serverLogs.failure('server.shutdown_failed', safeErrorFields(closeError)); }
    }
    process.exitCode = 1;
  }
}
await bootstrap();
