import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyHelmet from '@fastify/helmet';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ trustProxy: true }),
    { bufferLogs: true },
  );

  await app.register(fastifyHelmet, {
    contentSecurityPolicy: false, // enabled per-route in web-shell
  });
  await app.register(fastifyCookie, {
    secret: process.env.API_SESSION_SECRET ?? 'dev-only-change-me',
  });

  app.enableCors({
    origin: process.env.API_CORS_ORIGIN?.split(',') ?? ['http://localhost:4200'],
    credentials: true,
  });

  // Note: payload validation is handled inside controllers via Zod schemas
  // from @openiga/api-contracts. We deliberately do not install class-validator.
  app.setGlobalPrefix('api');

  const port = Number(process.env.API_PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  Logger.log(`OpenIGA API listening on http://localhost:${port}/api`, 'Bootstrap');
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Fatal bootstrap error', err);
  process.exit(1);
});
