import express, { type Express } from 'express';

const app = express();
app.disable('x-powered-by');
let api: Express | undefined;
let startup: Promise<void> | undefined;

async function initialize(): Promise<void> {
  let logFailure = (error: unknown) => {
    const errorType = error instanceof Error ? error.name : 'UnknownError';
    console.error(JSON.stringify({ event: 'server.vercel_start_failed', errorType }));
  };
  try {
    const { safeErrorFields, serverLogs } = await import('./common/logging/structured-logger.js');
    logFailure = error => serverLogs.failure('server.vercel_start_failed', safeErrorFields(error));
    serverLogs.info('server.vercel_starting');
    const { createApiApplication } = await import('./application.js');
    const nest = await createApiApplication();
    await nest.init();
    serverLogs.info('server.vercel_ready');
    api = nest.getHttpAdapter().getInstance();
  } catch (error) {
    logFailure(error);
  } finally {
    startup = undefined;
  }
}

async function waitForStartup(): Promise<void> {
  startup ??= initialize();
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<void>(resolve => {
    timer = setTimeout(() => {
      console.error(JSON.stringify({ event: 'server.vercel_start_timeout' }));
      resolve();
    }, 10_000);
  });
  await Promise.race([startup, timeout]);
  clearTimeout(timer);
}

app.use(async (request, response, next) => {
  // A timeout only ends this request. Later requests can reuse the same initialization.
  if (!api) await waitForStartup();
  if (!api) {
    response.set('Cache-Control', 'no-store');
    response.status(503).json({ statusCode: 503, message: 'API temporarily unavailable.' });
    return;
  }
  api(request, response, next);
});

export default app;
