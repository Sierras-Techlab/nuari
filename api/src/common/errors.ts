import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';
import { safeErrorFields, serverLogs, type StructuredLogger } from './logging/structured-logger.js';

export class ApiError extends HttpException {
  constructor(status: number, code: string, message: string, fieldErrors?: Record<string, string[]>, readonly retryAfter?: number) {
    super({ code, message, ...(fieldErrors ? { fieldErrors } : {}) }, status);
  }
}

export const unauthenticated = (): ApiError => new ApiError(401, 'UNAUTHENTICATED', 'Iniciá sesión para continuar.');
export const invalidToken = (): ApiError => new ApiError(400, 'INVALID_TOKEN', 'El enlace no es válido o venció.');

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(private readonly logs: StructuredLogger = serverLogs) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    response.setHeader('Cache-Control', 'no-store');
    if (exception instanceof ApiError) {
      const payload = exception.getResponse();
      if (typeof payload === 'object' && 'code' in payload) response.locals.logErrorCode = payload.code;
      if (exception.retryAfter) response.setHeader('Retry-After', exception.retryAfter);
      response.status(exception.getStatus()).json(payload);
      return;
    }
    const unavailable = exception instanceof Prisma.PrismaClientInitializationError ||
      (exception instanceof Prisma.PrismaClientKnownRequestError && ['P1001', 'P1002', 'P1008', 'P1017', 'P2024'].includes(exception.code));
    if (unavailable) {
      response.locals.logErrorCode = 'SERVICE_UNAVAILABLE';
      this.logs.failure('database.unavailable', safeErrorFields(exception));
      response.status(503).json({ code: 'SERVICE_UNAVAILABLE', message: 'El servicio no está disponible. Intentá nuevamente.' });
      return;
    }
    if (exception instanceof HttpException || (typeof exception === 'object' && exception !== null && 'status' in exception)) {
      const status = exception instanceof HttpException ? exception.getStatus() : Reflect.get(exception, 'status');
      if (typeof status === 'number' && status >= 400 && status < 500) {
        const code = status === 404 ? 'NOT_FOUND' : 'VALIDATION_ERROR';
        response.locals.logErrorCode = code;
        response.status(status).json({ code, message: 'La solicitud no es válida.' });
        return;
      }
    }
    response.locals.logErrorCode = 'INTERNAL_ERROR';
    this.logs.failure('http.request.failed', safeErrorFields(exception));
    response.status(500).json({ code: 'INTERNAL_ERROR', message: 'No se pudo completar la solicitud.' });
  }
}
