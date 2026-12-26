import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { NextFunction, Response } from 'express';
import type { TenantRequest } from '../../organizations/tenant.guard.js';
import { serverLogs, type StructuredLogger } from './structured-logger.js';

const methods = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'CONNECT', 'TRACE']);

export function requestLogging(logger: StructuredLogger = serverLogs) {
  return (request: TenantRequest, response: Response, next: NextFunction): void => {
    const requestId = randomUUID();
    const started = performance.now();
    const method = methods.has(request.method) ? request.method : 'OTHER';
    response.setHeader('X-Request-Id', requestId);
    let ended = false;

    const details = () => {
      const path: unknown = request.route?.path;
      const route = typeof path === 'string' && /^\/[a-zA-Z0-9_/:.*-]{0,200}$/.test(path) ? path : 'unresolved';
      const organizationId = request.tenant?.organizationId;
      return {
        method, route, durationMs: Math.round((performance.now() - started) * 100) / 100,
        ...(organizationId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(organizationId) ? { organizationId } : {}),
      };
    };

    response.once('finish', () => {
      if (ended) return;
      ended = true;
      logger.withRequest(requestId, () => {
        const status = response.statusCode;
        const code: unknown = response.locals.logErrorCode;
        const fields = { ...details(), status, ...(typeof code === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(code) ? { code } : {}) };
        if (status >= 500) logger.failure('http.request.completed', fields);
        else if ([401, 403, 429].includes(status)) logger.warning('http.request.completed', fields);
        else logger.info('http.request.completed', fields);
      });
    });
    response.once('close', () => {
      if (ended) return;
      ended = true;
      logger.withRequest(requestId, () => logger.warning('http.request.aborted', details()));
    });

    logger.withRequest(requestId, () => {
      logger.info('http.request.started', { method });
      next();
    });
  };
}
