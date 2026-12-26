import 'reflect-metadata';
import { EventEmitter } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { Controller, Get, Injectable, Param, Post, Req, UseGuards, type CanActivate, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { json, type Request, type Response } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import { ApiError, ApiExceptionFilter } from '../errors.js';
import { requestLogging } from './request-logging.js';
import { safeErrorFields, StructuredLogger } from './structured-logger.js';

const lines: string[] = [];
const logs = new StructuredLogger(line => lines.push(line));
const records = () => lines.map(line => JSON.parse(line) as Record<string, unknown>);
const organizationId = '11111111-1111-4111-8111-111111111111';

@Injectable()
class RejectGuard implements CanActivate {
  canActivate(): boolean { throw new ApiError(403, 'PERMISSION_DENIED', 'Denegado.'); }
}

@Controller('probe')
class ProbeController {
  @Get('failure')
  failure(): never { throw new TypeError('password=PRIVATE_ERROR'); }

  @Get('database')
  database(): never { throw new Prisma.PrismaClientInitializationError('password=PRIVATE_DATABASE', '7'); }

  @Get('database-code')
  databaseCode(): never { throw new Prisma.PrismaClientKnownRequestError('password=PRIVATE_DATABASE', { code: 'P1001', clientVersion: '7' }); }

  @Get('denied')
  @UseGuards(RejectGuard)
  denied(): void {}

  @Post('body')
  body(): object { return { ok: true }; }

  @Get('items/:id')
  async item(@Param('id') id: string, @Req() req: Request): Promise<object> {
    Object.assign(req, { tenant: { organizationId } });
    await delay(id === 'PRIVATE_SLOW' ? 25 : 1);
    logs.info('probe.operation');
    return { ok: true };
  }
}

describe('HTTP request logging', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ controllers: [ProbeController], providers: [RejectGuard] }).compile();
    app = module.createNestApplication({ bodyParser: false, logger: false });
    app.use(requestLogging(logs));
    app.use(json());
    app.useGlobalFilters(new ApiExceptionFilter(logs));
    await app.init();
  });

  beforeEach(() => { lines.length = 0; });
  afterAll(async () => { await app.close(); });

  it('logs route templates and correlated concurrent operations without input values', async () => {
    const responses = await Promise.all([
      request(app.getHttpServer()).get('/probe/items/PRIVATE_SLOW?token=PRIVATE_QUERY').set('X-Request-Id', 'PRIVATE_HEADER').set('Cookie', 'session=PRIVATE_COOKIE'),
      request(app.getHttpServer()).get('/probe/items/PRIVATE_FAST'),
    ]);
    const ids = responses.map(response => response.headers['x-request-id'] as string);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
      const events = records().filter(record => record.requestId === id);
      expect(events.map(record => record.event)).toEqual(['http.request.started', 'probe.operation', 'http.request.completed']);
      expect(events[2]).toMatchObject({ level: 'info', method: 'GET', route: '/probe/items/:id', status: 200, organizationId });
      expect(events[2].durationMs).toBeGreaterThanOrEqual(0);
      expect(events[2].time).toMatch(/Z$/);
    }
    expect(lines.join('')).not.toContain('PRIVATE_');
  });

  it('records safe details for unexpected and database failures', async () => {
    const failure = await request(app.getHttpServer()).get('/probe/failure').expect(500);
    await request(app.getHttpServer()).get('/probe/database').expect(503);
    await request(app.getHttpServer()).get('/probe/database-code').expect(503);
    const failed = records().find(record => record.event === 'http.request.failed');
    expect(failed).toMatchObject({ level: 'error', requestId: failure.headers['x-request-id'], errorType: 'TypeError' });
    expect(records().find(record => record.event === 'database.unavailable')).toMatchObject({ level: 'error', errorType: 'PrismaClientInitializationError' });
    expect(records().filter(record => record.event === 'database.unavailable').at(-1)).toMatchObject({ databaseCode: 'P1001' });
    expect(records().filter(record => record.event === 'http.request.completed').map(record => record.code)).toEqual(['INTERNAL_ERROR', 'SERVICE_UNAVAILABLE', 'SERVICE_UNAVAILABLE']);
    expect(lines.join('')).not.toContain('PRIVATE_');
  });

  it('logs guard denials and omits request bodies and unknown paths', async () => {
    await request(app.getHttpServer()).get('/probe/denied').expect(403);
    await request(app.getHttpServer()).post('/probe/body').send({ password: 'PRIVATE_BODY' }).expect(201);
    await request(app.getHttpServer()).post('/probe/body').set('Content-Type', 'application/json').send('{"password":"PRIVATE_MALFORMED"').expect(400);
    await request(app.getHttpServer()).get('/PRIVATE_MISSING').expect(404);
    expect(records().find(record => record.status === 403)).toMatchObject({ level: 'warn', code: 'PERMISSION_DENIED', route: '/probe/denied' });
    expect(records().find(record => record.status === 404)).toMatchObject({ route: 'unresolved', code: 'NOT_FOUND' });
    expect(lines.join('')).not.toContain('PRIVATE_');
  });

  it('emits only one terminal event when a response closes early', () => {
    const response = Object.assign(new EventEmitter(), { locals: {}, statusCode: 200, setHeader: () => undefined });
    requestLogging(logs)({ method: 'GET', route: { path: '/probe/:id' } } as unknown as Request, response as unknown as Response, () => undefined);
    response.emit('close');
    response.emit('finish');
    expect(records().map(record => record.event)).toEqual(['http.request.started', 'http.request.aborted']);
  });
});

describe('safe structured logging', () => {
  it('drops raw framework messages, stack traces and exception messages', () => {
    const output: string[] = [];
    const logger = new StructuredLogger(line => output.push(line), () => new Date('2026-12-20T12:00:00Z'));
    const error = new Error('PRIVATE_MESSAGE');
    logger.error(error, 'PRIVATE_STACK', 'AppModule');
    logger.log('PRIVATE_MESSAGE', 'NestFactory');
    logger.failure('test.failure', safeErrorFields(error));
    logger.info('test.fields', { method: 'GET', password: 'PRIVATE_EXTRA' } as { method: string });
    const injected = new Error('PRIVATE_MESSAGE\n    at fake (D:/src/PRIVATE_PATH.ts:1:1)');
    logger.failure('test.injected', safeErrorFields(injected));
    logger.error('PRIVATE_MESSAGE', 'PRIVATE_CONTEXT');
    expect(output.join('')).not.toContain('PRIVATE_');
    expect(JSON.parse(output[0])).toMatchObject({ time: '2026-12-20T12:00:00.000Z', level: 'error', context: 'AppModule', errorType: 'Error' });
    expect(safeErrorFields('PRIVATE_VALUE')).toEqual({ errorType: 'UnknownError' });
    const located = new Error('PRIVATE_MESSAGE');
    located.stack = 'Error: PRIVATE_MESSAGE\n    at example (D:/project/api/src/common/errors.ts:10:2)';
    expect(safeErrorFields(located)).toEqual({ errorType: 'Error', errorLocation: 'common/errors.ts:10:2' });
  });
});
