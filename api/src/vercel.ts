import express, { type Express } from 'express';
import { safeErrorFields, serverLogs } from './common/logging/structured-logger.js';

let handler: Express;

try {
  const { createApiApplication } = await import('./application.js');
  const app = await createApiApplication();
  await app.init();
  handler = app.getHttpAdapter().getInstance();
} catch (error: unknown) {
  serverLogs.failure('server.vercel_start_failed', safeErrorFields(error));
  handler = express();
  handler.use((_request, response) => {
    response.status(503).json({ statusCode: 503, message: 'API temporarily unavailable.' });
  });
}

export default handler;
