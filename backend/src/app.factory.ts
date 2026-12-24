import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { AppModule } from './app.module';

function resolveFrontendDist(): string | null {
  const candidates = [
    process.env.STATIC_DIR,
    join(process.cwd(), '..', 'frontend', 'dist'),
    join(process.cwd(), 'frontend', 'dist'),
    join(__dirname, '..', '..', '..', 'frontend', 'dist'),
    join(__dirname, '..', '..', 'frontend', 'dist'),
  ].filter((p): p is string => !!p);

  return candidates.find((p) => existsSync(join(p, 'index.html'))) ?? null;
}

export async function createApp(): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  app.setGlobalPrefix('api');
  app.enableCors({ origin: true, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );

  if (process.env.SWAGGER_ENABLED !== 'false') {
    const config = new DocumentBuilder()
      .setTitle('Онлайн-запись — API')
      .setDescription(
        'Прототип сервиса онлайн-записи: регистрация администратора, настройка расписания, ' +
          'бронирование слотов по 60 минут, личный кабинет клиента и webhook-интеграция. ' +
          'Тестовый код подтверждения телефона: 0000.',
      )
      .setVersion('0.1.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'jwt',
      )
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      jsonDocumentUrl: 'api/docs-json',
    });
  }

  // Статика Quasar + SPA-fallback для клиентских маршрутов (/book/:slug и т.д.).
  // Регистрируется до инициализации роутов Nest, но не перехватывает /api/*.
  if (process.env.SERVE_STATIC !== 'false') {
    const distDir = resolveFrontendDist();
    if (distDir) {
      app.useStaticAssets(distDir, { index: false });
      app.use((req, res, next) => {
        if (req.method !== 'GET') return next();
        if (req.path === '/api' || req.path.startsWith('/api/')) return next();
        if (extname(req.path)) return next(); // отсутствующий ассет -> 404
        res.sendFile(join(distDir, 'index.html'));
      });
    }
  }

  return app;
}
