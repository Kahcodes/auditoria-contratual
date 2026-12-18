import { AssistantService } from './ai/assistant.service.js';
import { PrismaService } from './prisma.service.js';
import { ContractsService } from './contracts/contracts.service.js';
import { AuthService } from './auth/auth.service.js';
import { AuthController } from './auth/auth.controller.js';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ContractsController } from './contracts/contracts.controller.js';

@Module({
  imports: [],
  controllers: [AuthController, AppController, ContractsController],
  providers: [
    AssistantService,
    PrismaService,
    ContractsService,
    AuthService,
    AppService,
  ],
})
export class AppModule {}
