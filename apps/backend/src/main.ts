import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ConfigService } from '@nestjs/config';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app/app.module';
import type { AppConfig } from './config';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
    { bufferLogs: true }
  );

  app.useLogger(app.get(Logger));

  app.enableCors({
    origin: true,
    credentials: true,
  });

  await app.register(require('@fastify/helmet') as any, {
    contentSecurityPolicy: false, // disable CSP to avoid blocking frontend resources
  });

  await app.register(
    require('@fastify/multipart') as any,
    { limits: { fileSize: 50 * 1024 * 1024 } } // 50MB
  );

  const configService = app.get(ConfigService);
  const port = configService.get<AppConfig>('app')!.port;
  await app.listen(port, '0.0.0.0');

  const logger = app.get(Logger);
  logger.log(`Backend running on http://0.0.0.0:${port}`);
}

bootstrap();
