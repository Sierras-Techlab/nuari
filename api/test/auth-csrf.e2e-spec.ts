import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { configureApp } from '../src/app.config.js';
import { Clock } from '../src/common/clock.js';
import { AuthCookies } from '../src/common/cookies.js';
import { CsrfGuard } from '../src/common/csrf.guard.js';
import { CsrfService } from '../src/common/csrf.js';
import { RateLimiter } from '../src/common/rate-limiter.js';
import { SecurityConfig } from '../src/common/security.config.js';
import { IdentityController } from '../src/identity/identity.controller.js';
import { IdentityService } from '../src/identity/identity.service.js';

describe('registration CSRF HTTP contract without a database', () => {
  const origin = 'http://localhost:3000';
  const register = vi.fn();
  let app: INestApplication;

  beforeAll(async () => {
    const fixture = await Test.createTestingModule({
      controllers: [IdentityController],
      providers: [
        AuthCookies, CsrfService,
        { provide: SecurityConfig, useValue: {
          production: false, webOrigin: origin, csrfSecret: 'a'.repeat(32),
          sessionCookie: 'nuari_session', csrfCookie: 'nuari_csrf', trustedProxies: [],
        } },
        { provide: Clock, useValue: { now: () => new Date() } },
        { provide: RateLimiter, useValue: { consume: vi.fn() } },
        { provide: IdentityService, useValue: { register } },
      ],
    }).compile();
    app = fixture.createNestApplication({ bodyParser: false });
    app.useLogger(false);
    app.useGlobalGuards(new CsrfGuard(app.get(CsrfService)));
    configureApp(app, origin);
    await app.init();
  });
  afterAll(async () => { await app?.close(); });

  it('rejects a stale token, accepts its replacement and keeps foreign origins blocked', async () => {
    const client = request.agent(app.getHttpServer());
    const first = await client.get('/api/auth/csrf').set('Origin', origin).expect(200);
    const second = await client.get('/api/auth/csrf').set('Origin', origin).expect(200);
    const body = { name: 'Juan Pérez', email: 'juan@example.test', password: 'correct horse battery' };
    const post = (token: string, requestOrigin: string) => client.post('/api/auth/register')
      .set('Origin', requestOrigin).set('X-CSRF-Token', token).send(body);
    expect((await post(first.body.csrfToken, origin).expect(403)).body.code).toBe('CSRF_INVALID');
    expect(register).not.toHaveBeenCalled();
    expect((await post(second.body.csrfToken, 'https://other.example').expect(403)).body.code).toBe('CSRF_INVALID');
    expect(register).not.toHaveBeenCalled();
    await post(second.body.csrfToken, origin).expect(202);
    expect(register).toHaveBeenCalledOnce();
  });
});
