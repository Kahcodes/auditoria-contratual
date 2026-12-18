import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AssistantService } from '../ai/assistant.service.js';
import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';

import { Papeis, RegionalRbacGuard } from '../guards/regional-rbac.guard.js';
import { ContractsService, type Escolha } from './contracts.service.js';

type RegionalRequest = { userRegional: string; userId: string };
const limiteIA = {
  default: {
    limit: 10,
    ttl: 60_000,
    getTracker: (req: Record<string, unknown>) => String(req.userId),
  },
};

@Controller('contracts')
@UseGuards(RegionalRbacGuard)
export class ContractsController {
  constructor(
    @Inject(AssistantService) private assistant: AssistantService,
    @Inject(ContractsService) private contracts: ContractsService,
  ) {}
  @Get()
  @Papeis(['LEITOR', 'AUDITOR'])
  listarContratos(@Req() req: RegionalRequest) {
    return this.contracts.listar(req.userRegional);
  }

  @Get('exceptions')
  @Papeis(['LEITOR', 'AUDITOR'])
  listarExcecoes(@Req() req: RegionalRequest) {
    return this.contracts.excecoes(req.userRegional);
  }

  @Get(':id/audit')
  @Papeis(['LEITOR', 'AUDITOR'])
  async auditarContrato(@Param('id') id: string, @Req() req: RegionalRequest) {
    return {
      ...(await this.contracts.auditar(id, req.userRegional)),
      ai_mode: this.assistant.modo,
    };
  }

  @Post(':id/decisions')
  @Papeis(['AUDITOR'])
  registrarDecisao(
    @Req() req: RegionalRequest,
    @Param('id') id: string,
    @Body() body: Escolha,
  ) {
    return this.contracts.decidir(id, req.userRegional, req.userId, body);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle(limiteIA)
  @Sse(':id/draft')
  @Papeis(['AUDITOR'])
  async minuta(
    @Req() req: RegionalRequest,
    @Param('id') id: string,
    @Query('movimento') movimento: string,
    @Query('alerta') codigo: string,
  ) {
    const audit = await this.contracts.auditar(id, req.userRegional);
    return this.assistant.minuta(audit, movimento, codigo, req.userId);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle(limiteIA)
  @Sse(':id/ask')
  @Papeis(['LEITOR', 'AUDITOR'])
  async perguntarIa(
    @Req() req: RegionalRequest,
    @Param('id') id: string,
    @Query('q') pergunta?: string,
    @Query('movimento') movimento?: string,
    @Query('alerta') alerta?: string,
  ) {
    const audit = await this.contracts.auditar(id, req.userRegional);
    return this.assistant.responder(
      audit,
      pergunta,
      movimento,
      alerta,
      req.userId,
    );
  }
}
