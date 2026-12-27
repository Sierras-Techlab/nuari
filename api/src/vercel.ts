import type { RequestListener } from 'node:http';

let handler: RequestListener;
let logFailure = (error: unknown) => {
  const errorType = error instanceof Error ? error.name : 'UnknownError';
  console.error(JSON.stringify({ event: 'server.vercel_start_failed', errorType }));
};

try {
  const { safeErrorFields, serverLogs } = await import('./common/logging/structured-logger.js');
  logFailure = (error: unknown) => serverLogs.failure('server.vercel_start_failed', safeErrorFields(error));
  const { createApiApplication } = await import('./application.js');
  const app = await createApiApplication();
  await app.init();
  handler = app.getHttpAdapter().getInstance();
} catch (error: unknown) {
  logFailure(error);
  handler = (_request, response) => {
    response.setHeader('content-type', 'application/json; charset=utf-8');
    response.statusCode = 503;
    response.end(JSON.stringify({ statusCode: 503, message: 'API temporarily unavailable.' }));
  };
}

export default handler;
