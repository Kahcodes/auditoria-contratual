import { ThrottlerModule } from '@nestjs/throttler';
import { AssistantService } from './ai/assistant.service.js';
import { PrismaService } from './prisma.service.js';
import { ContractsService } from './contracts/contracts.service.js';
import { AuthService } from './auth/auth.service.js';
import { AuthController } from './auth/auth.controller.js';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { ContractsController } from './contracts/contracts.controller.js';

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }])],
  controllers: [AuthController, AppController, ContractsController],
  providers: [AssistantService, PrismaService, ContractsService, AuthService],
})
export class AppModule {}
