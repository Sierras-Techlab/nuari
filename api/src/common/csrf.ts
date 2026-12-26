import { Injectable } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import type { Request } from 'express';
import { Clock } from './clock.js';
import { constantEqual, isToken, randomToken, sha256 } from './crypto.js';
import { ApiError } from './errors.js';
import { cookieValue } from './request.js';
import { SecurityConfig } from './security.config.js';
import { serverLogs } from './logging/structured-logger.js';

type CsrfFailure = 'CSRF_CROSS_SITE' | 'CSRF_ORIGIN_MISMATCH' | 'CSRF_ORIGIN_MISSING' |
  'CSRF_CONTENT_TYPE' | 'CSRF_TOKEN_MISSING' | 'CSRF_TOKEN_MISMATCH' |
  'CSRF_TOKEN_INVALID' | 'CSRF_SIGNATURE_INVALID';

@Injectable()
export class CsrfService {
  constructor(private readonly config: SecurityConfig, private readonly clock: Clock) {}

  private context(sessionToken?: string): string {
    return sessionToken ? sha256(sessionToken) : 'anonymous';
  }

  private sign(payload: string, sessionToken?: string): string {
    // The session hash is signing context only; it is never serialized in the token.
    return createHmac('sha256', this.config.csrfSecret).update(`${payload}.${this.context(sessionToken)}`).digest('base64url');
  }

  issue(sessionToken?: string): string {
    const payload = `${randomToken()}.${this.clock.now().getTime() + 3_600_000}`;
    return `${payload}.${this.sign(payload, sessionToken)}`;
  }

  checkOrigin(request: Request, mutation: boolean): void {
    const origin = request.get('origin');
    const site = request.get('sec-fetch-site');
    if (site === 'cross-site') return this.invalid('CSRF_CROSS_SITE');
    if (origin !== undefined && origin !== this.config.webOrigin) return this.invalid('CSRF_ORIGIN_MISMATCH');
    if (origin === undefined && (mutation || site !== 'same-origin')) return this.invalid('CSRF_ORIGIN_MISSING');
    if (mutation && request.headers['content-length'] !== '0' && (request.headers['transfer-encoding'] || Number(request.headers['content-length'] || 0) > 0) && !request.is('application/json')) {
      return this.invalid('CSRF_CONTENT_TYPE');
    }
  }

  verify(request: Request): void {
    this.checkOrigin(request, true);
    const header = request.get('x-csrf-token');
    const cookie = cookieValue(request, this.config.csrfCookie);
    if (!header || !cookie) return this.invalid('CSRF_TOKEN_MISSING');
    if (header.length > 200 || !constantEqual(header, cookie)) return this.invalid('CSRF_TOKEN_MISMATCH');
    const [nonce, expiration, signature, ...extra] = header.split('.');
    if (extra.length || !isToken(nonce) || !/^\d{13}$/.test(expiration || '') || !isToken(signature) || this.clock.now().getTime() >= Number(expiration) || Number(expiration) > this.clock.now().getTime() + 3_600_000) return this.invalid('CSRF_TOKEN_INVALID');
    if (!constantEqual(signature, this.sign(`${nonce}.${expiration}`, cookieValue(request, this.config.sessionCookie)))) return this.invalid('CSRF_SIGNATURE_INVALID');
  }

  private invalid(reason: CsrfFailure): never {
    serverLogs.warning('security.csrf_rejected', { code: reason });
    throw new ApiError(403, 'CSRF_INVALID', 'La solicitud no pudo verificarse.');
  }
}
