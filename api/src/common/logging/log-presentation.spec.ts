import { describe, expect, it } from 'vitest';
import { formatLogLine, resolveLogPresentation, type LogEntry } from './log-presentation.js';
import { StructuredLogger } from './structured-logger.js';

const entry: LogEntry = {
  time: '2026-12-20T15:30:00.123Z', level: 'info', event: 'http.request.completed',
  requestId: 'request-123', method: 'GET', route: '/api/health', status: 200, durationMs: 2.4,
};

describe('log presentation', () => {
  it('chooses readable output for interactive development and JSON for production or redirected output', () => {
    expect(resolveLogPresentation({}, true)).toEqual({ format: 'pretty', color: true });
    expect(resolveLogPresentation({}, false)).toEqual({ format: 'json', color: false });
    expect(resolveLogPresentation({ NODE_ENV: 'production' }, true)).toEqual({ format: 'json', color: false });
    expect(resolveLogPresentation({ LOG_FORMAT: 'json' }, true)).toEqual({ format: 'json', color: false });
    expect(resolveLogPresentation({ LOG_FORMAT: 'pretty' }, false)).toEqual({ format: 'pretty', color: false });
    expect(resolveLogPresentation({ NO_COLOR: '' }, true)).toEqual({ format: 'pretty', color: false });
  });

  it('formats requests, errors and identifiers on one readable line', () => {
    const line = formatLogLine(entry, { format: 'pretty', color: false });
    expect(line).toBe('2026-12-20 15:30:00.123Z INFO  HTTP ← GET /api/health 200 2.4 ms req=request-123\n');
    const error = formatLogLine({ ...entry, level: 'error', event: 'database.unavailable', errorType: 'Error', databaseCode: 'P1001' }, { format: 'pretty', color: true });
    expect(error).toContain('\u001b[31mERROR');
    expect(error).toContain('PostgreSQL no disponible type=Error db=P1001 req=request-123');
    expect(formatLogLine({ ...entry, route: '/api/\u001b[31m\nother' }, { format: 'pretty', color: false })).not.toContain('\u001b');
  });

  it('preserves JSON and framework events for machine processing', () => {
    const framework: LogEntry = { time: entry.time, level: 'info', event: 'framework.log', context: 'InstanceLoader' };
    expect(formatLogLine(framework, { format: 'pretty', color: false })).toBeUndefined();
    expect(JSON.parse(formatLogLine(framework, { format: 'json', color: false })!)).toEqual(framework);
    expect(JSON.parse(formatLogLine(entry, { format: 'json', color: false })!)).toEqual(entry);
  });

  it('uses the same safe fields in pretty output', () => {
    const output: string[] = [];
    const logger = new StructuredLogger(line => output.push(line), () => new Date(entry.time), { format: 'pretty', color: false });
    logger.withRequest('request-123', () => logger.failure('http.request.failed', {
      errorType: 'TypeError', password: 'PRIVATE_PASSWORD',
    } as { errorType: string }));
    expect(output[0]).toContain('Error inesperado en solicitud type=TypeError req=request-123');
    expect(output[0]).not.toContain('PRIVATE_PASSWORD');
  });
});
