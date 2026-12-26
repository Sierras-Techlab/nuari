export type LogLevel = 'info' | 'warn' | 'error' | 'debug';
export type LogFields = {
  method?: string;
  route?: string;
  status?: number;
  durationMs?: number;
  organizationId?: string;
  code?: string;
  errorType?: string;
  errorLocation?: string;
  databaseCode?: string;
  scope?: string;
  port?: number;
  signal?: string;
  context?: string;
};
export type LogEntry = { time: string; level: LogLevel; event: string; requestId?: string } & LogFields;
export type LogPresentation = { format: 'pretty' | 'json'; color: boolean };

export function resolveLogPresentation(env: NodeJS.ProcessEnv, isTerminal: boolean): LogPresentation {
  const requested = env.LOG_FORMAT?.trim().toLowerCase();
  const format = requested === 'pretty' || requested === 'json'
    ? requested
    : isTerminal && env.NODE_ENV !== 'production' ? 'pretty' : 'json';
  return { format, color: format === 'pretty' && isTerminal && env.NO_COLOR === undefined };
}

const labels = new Map<string, string>([
  ['server.started', 'Servidor iniciado'],
  ['server.stopping', 'Cerrando servidor'],
  ['server.stopped', 'Servidor detenido'],
  ['server.start_failed', 'Falló el arranque del servidor'],
  ['server.shutdown_failed', 'Falló el cierre del servidor'],
  ['http.request.failed', 'Error inesperado en solicitud'],
  ['database.unavailable', 'PostgreSQL no disponible'],
  ['auth.login_failed', 'Inicio de sesión fallido'],
  ['auth.session_revoked', 'Sesión revocada'],
  ['auth.password_reset_sessions_revoked', 'Sesiones revocadas tras restablecer la contraseña'],
  ['security.rate_limited', 'Límite de solicitudes alcanzado'],
  ['security.csrf_rejected', 'Solicitud rechazada por CSRF'],
  ['organization.created_trial_granted', 'Organización creada con prueba'],
  ['email.dispatch_saturated', 'Cola de correo saturada'],
  ['email.delivery_failed', 'Falló el envío de correo'],
  ['email.shutdown_timeout', 'Tiempo de cierre del correo agotado'],
  ['framework.log', 'Nest'],
  ['framework.warn', 'Advertencia de Nest'],
  ['framework.error', 'Error de Nest'],
  ['framework.fatal', 'Error fatal de Nest'],
]);

const startupContexts = new Set([
  'NestFactory', 'InstanceLoader', 'RoutesResolver', 'RouterExplorer', 'NestApplication',
  'NestApplicationContext', 'DependenciesScanner', 'Injector',
]);
const clean = (value: string | number): string => String(value).replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ');

export function formatLogLine(entry: LogEntry, presentation: LogPresentation): string | undefined {
  if (presentation.format === 'json') return `${JSON.stringify(entry)}\n`;
  // Nest's repetitive startup messages have no useful details in the safe log record.
  if (entry.event === 'framework.log' && entry.context && startupContexts.has(entry.context)) return undefined;

  const paint = (value: string, color: number): string => presentation.color ? `\u001b[${color}m${value}\u001b[0m` : value;
  const levelColor: Record<LogLevel, number> = { info: 36, warn: 33, error: 31, debug: 90 };
  const parts = [paint(clean(entry.time).replace('T', ' '), 90), paint(entry.level.toUpperCase().padEnd(5), levelColor[entry.level])];
  if (entry.event === 'http.request.started') {
    parts.push(`HTTP → ${clean(entry.method ?? 'OTHER')}`);
  } else if (entry.event === 'http.request.completed') {
    const status = entry.status === undefined ? '' : paint(clean(entry.status), entry.status >= 500 ? 31 : entry.status >= 400 ? 33 : 32);
    parts.push(`HTTP ← ${clean(entry.method ?? 'OTHER')} ${clean(entry.route ?? 'unresolved')} ${status}`.trimEnd());
    if (entry.durationMs !== undefined) parts.push(`${clean(entry.durationMs)} ms`);
  } else if (entry.event === 'http.request.aborted') {
    parts.push(`HTTP interrumpida ${clean(entry.method ?? 'OTHER')} ${clean(entry.route ?? 'unresolved')}`);
  } else {
    parts.push(clean(labels.get(entry.event) ?? entry.event));
  }

  const details: [string, string | number | undefined][] = [
    ['code', entry.code], ['type', entry.errorType], ['at', entry.errorLocation], ['db', entry.databaseCode],
    ['org', entry.organizationId], ['scope', entry.scope], ['port', entry.port], ['signal', entry.signal],
    ['context', entry.context], ['req', entry.requestId],
  ];
  for (const [name, value] of details) if (value !== undefined) parts.push(`${name}=${clean(value)}`);
  return `${parts.join(' ')}\n`;
}
