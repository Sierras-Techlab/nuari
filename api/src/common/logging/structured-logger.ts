import { AsyncLocalStorage } from 'node:async_hooks';
import type { LoggerService } from '@nestjs/common';
import { formatLogLine, resolveLogPresentation, type LogEntry, type LogFields, type LogLevel, type LogPresentation } from './log-presentation.js';

const fieldNames: (keyof LogFields)[] = [
  'method', 'route', 'status', 'durationMs', 'organizationId', 'code', 'errorType',
  'errorLocation', 'databaseCode', 'scope', 'port', 'signal', 'context',
];
const frameworkContexts = new Set([
  'AppModule', 'NestFactory', 'InstanceLoader', 'RoutesResolver', 'RouterExplorer',
  'NestApplication', 'NestApplicationContext', 'ExceptionsHandler', 'DependenciesScanner', 'Injector',
]);

const errorTypes = new Set([
  'Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'URIError',
  'PrismaClientInitializationError', 'PrismaClientKnownRequestError',
  'PrismaClientUnknownRequestError', 'PrismaClientValidationError',
]);

export function safeErrorFields(error: unknown): LogFields {
  if (!(error instanceof Error)) return { errorType: 'UnknownError' };
  const errorType = errorTypes.has(error.name) ? error.name : 'Error';
  // Keep only a source location from our code. Stack messages and absolute paths may contain secrets.
  const header = error.message ? `${error.name}: ${error.message}` : error.name;
  const frames = error.stack?.startsWith(`${header}\n`) ? error.stack.slice(header.length + 1).split('\n') : [];
  const frame = frames.find(line =>
    /^\s+at /.test(line) && !/[\\/]node_modules[\\/]/.test(line) && /[\\/](?:src|dist)[\\/][a-zA-Z0-9_./\\-]+\.(?:ts|js):\d+:\d+\)?$/.test(line),
  );
  const location = frame?.match(/[\\/](?:src|dist)[\\/]([a-zA-Z0-9_./\\-]+\.(?:ts|js):\d+:\d+)\)?$/)?.[1];
  const errorLocation = location && !location.includes('..') && location.length <= 160 ? location.replaceAll('\\', '/') : undefined;
  const code: unknown = Reflect.get(error, 'code') ?? Reflect.get(error, 'errorCode');
  const databaseCode = typeof code === 'string' && /^P\d{4}$/.test(code) ? code : undefined;
  return { errorType, ...(errorLocation ? { errorLocation } : {}), ...(databaseCode ? { databaseCode } : {}) };
}

export class StructuredLogger implements LoggerService {
  private readonly requests = new AsyncLocalStorage<string>();

  constructor(
    private readonly write: (line: string) => void = line => { process.stdout.write(line); },
    private readonly now: () => Date = () => new Date(),
    private readonly presentation: LogPresentation = { format: 'json', color: false },
  ) {}

  withRequest<T>(requestId: string, callback: () => T): T {
    return this.requests.run(requestId, callback);
  }

  private emit(level: LogLevel, event: string, fields: LogFields = {}): void {
    const requestId = this.requests.getStore();
    const safeFields: Record<string, string | number> = {};
    for (const key of fieldNames) {
      const value = fields[key];
      if (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) safeFields[key] = value;
    }
    const entry = { time: this.now().toISOString(), level, event, ...(requestId ? { requestId } : {}), ...safeFields } as LogEntry;
    const line = formatLogLine(entry, this.presentation);
    if (line !== undefined) this.write(line);
  }

  info(event: string, fields?: LogFields): void { this.emit('info', event, fields); }
  warning(event: string, fields?: LogFields): void { this.emit('warn', event, fields); }
  failure(event: string, fields?: LogFields): void { this.emit('error', event, fields); }

  // Nest can pass arbitrary messages and stack traces. Only retain its static context and safe error details.
  private frameworkContext(params: unknown[]): LogFields {
    const context = params.at(-1);
    return typeof context === 'string' && frameworkContexts.has(context) ? { context } : {};
  }
  log(_message: unknown, ...params: unknown[]): void { this.emit('info', 'framework.log', this.frameworkContext(params)); }
  warn(_message: unknown, ...params: unknown[]): void { this.emit('warn', 'framework.warn', this.frameworkContext(params)); }
  error(message: unknown, ...params: unknown[]): void { this.emit('error', 'framework.error', { ...this.frameworkContext(params), ...(message instanceof Error ? safeErrorFields(message) : {}) }); }
  fatal(message: unknown, ...params: unknown[]): void { this.emit('error', 'framework.fatal', { ...this.frameworkContext(params), ...(message instanceof Error ? safeErrorFields(message) : {}) }); }
  debug(_message: unknown, ...params: unknown[]): void { this.emit('debug', 'framework.debug', this.frameworkContext(params)); }
  verbose(_message: unknown, ...params: unknown[]): void { this.emit('debug', 'framework.verbose', this.frameworkContext(params)); }
}

export const serverLogs = new StructuredLogger(undefined, undefined, resolveLogPresentation(process.env, process.stdout.isTTY === true));
