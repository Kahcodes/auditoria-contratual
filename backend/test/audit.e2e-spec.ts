import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';

it('reproduz os saldos e a competência dos dados de demonstração no PostgreSQL', async () => {
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = module.createNestApplication();
  await app.init();
  try {
    const api = request(app.getHttpServer());
    for (const [login, password, id, teto, liquido, saldo, anexo] of [
      [
        'centro',
        process.env.DEMO_CENTRO_PASSWORD,
        'CT-2026-001',
        60000,
        1000,
        59000,
        'GED-01',
      ],
      [
        'norte',
        process.env.DEMO_NORTE_PASSWORD,
        'CT-2026-002',
        80000,
        1250,
        78750,
        'GED-02',
      ],
    ] as const) {
      const { body } = await api
        .post('/auth/login')
        .send({ login, password })
        .expect(200);
      const auth = 'Bearer ' + body.token;
      const lista = await api
        .get('/contracts')
        .set('Authorization', auth)
        .expect(200);
      const resumo = {
        cd_contrato: id,
        teto_atualizado: teto.toFixed(2),
        total_liquido_sap: liquido.toFixed(2),
        saldo_real: saldo.toFixed(2),
      };
      expect(lista.body).toContainEqual(expect.objectContaining(resumo));
      const { body: audit } = await api
        .get('/contracts/' + id + '/audit')
        .set('Authorization', auth)
        .expect(200);
      expect(audit.contrato).toMatchObject(resumo);
      expect(audit.anexos_juridicos).toMatchObject([{ id_anexo: anexo }]);
      if (login === 'centro') {
        expect(audit.timeline_juridica).toMatchObject([
          { tipo: 'CONTRATO_ORIGINAL', inicio: '2026-01-01' },
          { tipo: 'LPU', preco_id: 1, valor: '100.00' },
          { tipo: 'LPU', preco_id: 2, valor: '120.00', inicio: '2026-03-01' },
          { tipo: 'ADITIVO_FINANCEIRO', inicio: null, valor: '10000.00' },
        ]);
        expect(audit.timeline_lpu).toMatchObject([
          { vl_unitario: '100.00' },
          { vl_unitario: '120.00', dt_fim_vigencia: null },
        ]);
        expect(audit.faturas_auditadas).toMatchObject([
          {
            nr_doc_miro: 'MIRO-5001',
            preco_vigente_id: 1,
            cd_item_servico: 'SRV-01',
            vigencia: 'VIGENTE',
            qtd_medida: '10',
            total_esperado: '1000.00',
            total_calculado: '1200.00',
            qtd_coberta: '10',
            sla: '96.5',
            meta_sla: '98',
            qtd_acumulada: '10',
            qtd_excedente: '0',
            valor_excedente: '0.00',
            dt_execucao_servico: '15/02/2026',
            vl_unitario_vigente: '100.00',
            diferenca_total: '200.00',
          },
          {
            tp_movimento: 'ESTORNO',
            preco_vigente_id: null,
            dt_execucao_servico: null,
            valor_liquido_sap: '-200.00',
            possui_excecao: false,
            diferenca_total: null,
          },
        ]);
      } else {
        expect(audit.timeline_juridica).toContainEqual(
          expect.objectContaining({
            tipo: 'PRORROGACAO',
            inicio: null,
            fim: '2026-11-30',
          }),
        );
        expect(audit.contrato.dt_prorrogacao_fim).toBe('30/11/2026');
        expect(audit.faturas_auditadas).toMatchObject([
          {
            nr_doc_miro: 'MIRO-6001',
            vl_unitario_vigente: '250.00',
            possui_excecao: false,
          },
        ]);
      }
    }
  } finally {
    await app.close();
  }
}, 15000);
