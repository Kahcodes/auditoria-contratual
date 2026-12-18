import { ThrottlerGuard } from '@nestjs/throttler';
import { AssistantService } from '../ai/assistant.service.js';
import { Test } from '@nestjs/testing';
import { ContractsController } from './contracts.controller.js';
import { ContractsService } from './contracts.service.js';
import { RegionalRbacGuard } from '../guards/regional-rbac.guard.js';

it('encaminha o identificador de cada movimento e alerta ao serviço', async () => {
  const module = await Test.createTestingModule({
    controllers: [ContractsController],
    providers: [
      AssistantService,
      {
        provide: ContractsService,
        useValue: {
          decidir: async (
            _id: string,
            _regional: string,
            _autor: string,
            body: unknown,
          ) => body,
        },
      },
    ],
  })
    .overrideGuard(ThrottlerGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RegionalRbacGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const api = module.get(ContractsController);
  const req = { userRegional: 'NORTE', userId: 'teste' };
  for (const movimento_id of ['a', 'b']) {
    const body = {
      movimento_id,
      codigo: 'SLA_ABAIXO_META',
      acao: 'APROVAR' as const,
    };
    expect(await api.registrarDecisao(req, 'CT', body)).toEqual(body);
  }
  await module.close();
});
