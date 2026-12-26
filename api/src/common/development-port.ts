import { readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';

export function publishDevelopmentPort(server: Server, port: number): void {
  const path = '.nuari-api-port';
  const temporary = `${path}.${process.pid}`;
  const record = `${process.pid}:${port}`;
  writeFileSync(temporary, record, { mode: 0o600 });
  renameSync(temporary, path);
  server.once('close', () => {
    try {
      if (readFileSync(path, 'utf8') === record) unlinkSync(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  });
}
