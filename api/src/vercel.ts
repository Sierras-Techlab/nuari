import { createApiApplication } from './application.js';
import { safeErrorFields, serverLogs } from './common/logging/structured-logger.js';

const app = await createApiApplication().catch((error: unknown) => {
  serverLogs.failure('server.vercel_start_failed', safeErrorFields(error));
  throw error;
});

try {
  await app.init();
} catch (error: unknown) {
  serverLogs.failure('server.vercel_start_failed', safeErrorFields(error));
  throw error;
}

export default app.getHttpAdapter().getInstance();
