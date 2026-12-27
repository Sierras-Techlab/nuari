import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from './app.config.js';
import { AppModule } from './app.module.js';
import { serverLogs } from './common/logging/structured-logger.js';

export async function createApiApplication(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    logger: serverLogs,
    abortOnError: false,
  });
  configureApp(app);
  return app;
}
