import 'reflect-metadata';
import { loadEnv } from './common/load-env';
import { createApp } from './app.factory';

loadEnv();

async function bootstrap(): Promise<void> {
  const app = await createApp();
  const port = Number(process.env.PORT || 3000);
  await app.listen(port);
  console.log(`API: http://localhost:${port}/api`);
  console.log(`Swagger: http://localhost:${port}/api/docs`);
}

void bootstrap();
