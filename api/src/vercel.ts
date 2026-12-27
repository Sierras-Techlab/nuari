import type { IncomingMessage, ServerResponse } from 'node:http';
import type { RequestHandler } from 'express';
import { createApiApplication } from './application.js';
import { safeErrorFields, serverLogs } from './common/logging/structured-logger.js';

let expressHandler: Promise<RequestHandler> | undefined;

async function getExpressHandler(): Promise<RequestHandler> {
  expressHandler ??= (async () => {
    const app = await createApiApplication();
    await app.init();
    return app.getHttpAdapter().getInstance() as RequestHandler;
  })();
  return expressHandler;
}

export default async function handler(request: IncomingMessage, response: ServerResponse): Promise<void> {
  try {
    const handleRequest = await getExpressHandler();
    handleRequest(
      request as Parameters<RequestHandler>[0],
      response as Parameters<RequestHandler>[1],
      (error) => {
        if (!error) return;
        serverLogs.failure('serverless.request_failed', safeErrorFields(error));
        if (!response.headersSent) {
          response.statusCode = 500;
          response.setHeader('content-type', 'application/json; charset=utf-8');
        }
        response.end(JSON.stringify({ code: 'SERVICE_UNAVAILABLE', message: 'Nuari no está disponible en este momento.' }));
      },
    );
  } catch (error) {
    serverLogs.failure('serverless.start_failed', safeErrorFields(error));
    if (!response.headersSent) {
      response.statusCode = 500;
      response.setHeader('content-type', 'application/json; charset=utf-8');
    }
    response.end(JSON.stringify({ code: 'SERVICE_UNAVAILABLE', message: 'Nuari no está disponible en este momento.' }));
  }
}
