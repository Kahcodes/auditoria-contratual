import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma.service.js';

async function iniciar() {
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = module.createNestApplication();
  await app.init();
  return app;
}

it('persiste decisões independentes por alerta e movimento após reiniciar o Nest', async () => {
  const id = randomUUID();
  const db = new PrismaService();
  let app = await iniciar();
  const data = new Date('2026-02-01');
  try {
    const { senhaHash } = await db.usuario.findUniqueOrThrow({
      where: { login: 'centro' },
      select: { senhaHash: true },
    });
    await db.regional.create({
      data: {
        codigo: id,
        usuarios: { create: { login: id, senhaHash, papel: 'AUDITOR' } },
        contratos: {
          create: {
            cd_contrato: id,
            cd_categoria: 'TESTE',
            inicio: data,
            fim_original: data,
            teto_inicial: 500,
            observacao: '',
            medicoes: {
              create: {
                id_boletim: 'B',
                cd_item_servico: 'S',
                dt_execucao_servico: data,
                dt_aprovacao_campo: data,
                qtd_medida: 2,
                pct_sla_atingido: 90,
              },
            },
          },
        },
      },
    });
    await db.movimento.createMany({
      data: ['a', 'b'].map((s) => ({
        id: id + s,
        cd_contrato: id,
        nr_doc_miro: 'MESMO',
        id_boletim_ref: 'B',
        tp_movimento: 'FATURA' as const,
        dt_emissao_nf: data,
        qtd_faturada: 1,
        vl_unitario_cobrado: 100,
        vl_total_movimento: 100,
      })),
    });
    let api = request(app.getHttpServer());
    const { body } = await api
      .post('/auth/login')
      .send({ login: id, password: process.env.DEMO_CENTRO_PASSWORD })
      .expect(200);
    const auth = 'Bearer ' + body.token;
    const listar = () =>
      api.get('/contracts/exceptions').set('Authorization', auth).expect(200);
    const decidir = (codigo: string, acao: string, motivo?: string) =>
      api
        .post('/contracts/' + id + '/decisions')
        .set('Authorization', auth)
        .send({ movimento_id: id + 'a', codigo, acao, motivo });
    expect((await listar()).body).toHaveLength(4);
    await decidir('INVALIDO', 'APROVAR').expect(400);
    await decidir('SLA_ABAIXO_META', 'REJEITAR', 'inexistente').expect(400);
    const respostas = await Promise.all([
      decidir('SLA_ABAIXO_META', 'APROVAR'),
      decidir('SLA_ABAIXO_META', 'APROVAR'),
    ]);
    expect(respostas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      201, 409,
    ]);
    await decidir(
      'LPU_NAO_ENCONTRADA',
      'REJEITAR',
      'Aditivo em tramitação',
    ).expect(201);
    await app.close();
    app = await iniciar();
    api = request(app.getHttpServer());
    const fila = (await listar()).body;
    expect(fila).toHaveLength(4);
    expect(fila).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          movimento_id: id + 'a',
          codigo: 'SLA_ABAIXO_META',
          decisao: expect.objectContaining({
            acao: 'APROVAR',
            autor: { login: id },
          }),
        }),
        expect.objectContaining({
          movimento_id: id + 'a',
          codigo: 'LPU_NAO_ENCONTRADA',
          decisao: expect.objectContaining({
            acao: 'REJEITAR',
            motivo: 'Aditivo em tramitação',
          }),
        }),
        expect.objectContaining({
          movimento_id: id + 'b',
          codigo: 'SLA_ABAIXO_META',
          decisao: null,
        }),
        expect.objectContaining({
          movimento_id: id + 'b',
          codigo: 'LPU_NAO_ENCONTRADA',
          decisao: null,
        }),
      ]),
    );
  } finally {
    await app.close();
    await db.$transaction([
      db.decisao.deleteMany({
        where: { alerta: { movimento: { cd_contrato: id } } },
      }),
      db.alerta.deleteMany({ where: { movimento: { cd_contrato: id } } }),
      db.movimento.deleteMany({ where: { cd_contrato: id } }),
      db.medicao.deleteMany({ where: { cd_contrato: id } }),
      db.contrato.deleteMany({ where: { cd_contrato: id } }),
      db.usuario.deleteMany({ where: { login: id } }),
      db.regional.deleteMany({ where: { codigo: id } }),
    ]);
    await db.$disconnect();
  }
}, 20000);
