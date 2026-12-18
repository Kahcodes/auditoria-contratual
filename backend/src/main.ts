import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3001);
}
bootstrap().catch(() => {
  console.error('Falha ao iniciar a API. Confira a configuração e a porta.');
  process.exit(1);
});
