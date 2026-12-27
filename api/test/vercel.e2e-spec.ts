import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { RateLimiter } from '../src/common/rate-limiter.js';

describe('Vercel Express entrypoint', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.doUnmock('../src/application.js');
  });

  it('serves health and CSRF during a concurrent cold start', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('WEB_ORIGIN', 'http://localhost:3000');
    vi.stubEnv('DATABASE_URL', 'postgresql://localhost/nuari_test');
    const application = await import('../src/application.js');
    const create = vi.spyOn(application, 'createApiApplication');
    vi.spyOn(RateLimiter.prototype, 'consume').mockResolvedValue(undefined);
    const { default: app } = await import('../src/vercel.js');
    expect(create).not.toHaveBeenCalled();
    const [health, csrf] = await Promise.all([
      request(app).get('/api/health').expect(200),
      request(app).get('/api/auth/csrf').set('Sec-Fetch-Site', 'same-origin').expect(200),
    ]);
    expect(create).toHaveBeenCalledOnce();
    expect(health.body).toEqual({ status: 'ok' });
    expect(csrf.body.csrfToken).toEqual(expect.any(String));
    expect(csrf.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(csrf.headers['cache-control']).toBe('no-store');
  });

  it('returns 503 during a slow start and reuses the eventual instance', async () => {
    const application = await import('../src/application.js');
    const original = application.createApiApplication;
    const create = vi.spyOn(application, 'createApiApplication');
    vi.stubEnv('DATABASE_URL', 'postgresql://localhost/nuari_test');
    const { default: app } = await import('../src/vercel.js');
    let resume!: () => void;
    const paused = new Promise<void>(resolve => { resume = resolve; });
    create.mockImplementationOnce(async () => {
      await paused;
      return original();
    });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const first = request(app).get('/api/health').expect(503).then(result => result);
    await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
    await vi.advanceTimersByTimeAsync(10_000);
    await first;
    vi.useRealTimers();
    resume();
    await request(app).get('/api/health').expect(200);
    expect(create).toHaveBeenCalledOnce();
  });

  it('returns a generic 503 after a failed start and retries on the next request', async () => {
    const create = vi.fn().mockRejectedValue(new Error('private configuration'));
    vi.doMock('../src/application.js', () => ({ createApiApplication: create }));
    const { default: app } = await import('../src/vercel.js');
    const failure = await request(app).get('/api/health').expect(503);
    expect(failure.text).not.toContain('private configuration');
    expect(failure.headers['cache-control']).toBe('no-store');
    await request(app).get('/api/health').expect(503);
    expect(create).toHaveBeenCalledTimes(2);
  });
});
