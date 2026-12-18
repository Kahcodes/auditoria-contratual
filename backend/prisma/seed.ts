import { PrismaClient, type Prisma } from '@prisma/client';
import { url } from './database.js';
import { parseBrDate as date } from '../src/domain/audit-engine.js';
import {
  CONTRATOS_MOCK,
  MEDICOES_MOCK,
  LPU_MOCK,
  FATURAS_MOCK,
  ANEXOS_MOCK,
} from '../src/data/mock-data.js';

const db = new PrismaClient({ datasourceUrl: url });
try {
  const eventos: Prisma.EventoCreateManyInput[] = [];
  for (const c of CONTRATOS_MOCK) {
    const { cd_contrato } = c;
    // A origem não informa a data de eficácia financeira.
    [c.vl_aditivo_1, c.vl_aditivo_2].forEach((valor, i) => {
      if (valor)
        eventos.push({
          id: cd_contrato + '-aditivo-' + (i + 1),
          cd_contrato,
          tipo: 'ADITIVO_FINANCEIRO',
          valor,
        });
    });
    if (c.dt_prorrogacao_fim)
      eventos.push({
        id: cd_contrato + '-prazo',
        cd_contrato,
        tipo: 'PRORROGACAO',
        fim: date(c.dt_prorrogacao_fim),
      });
  }
  // IDs exclusivos deste conjunto fixo de demonstração, independentes do MIRO.
  const ids = ['demo-1', 'demo-2', 'demo-3'];
  if (ids.length !== FATURAS_MOCK.length)
    throw new Error('Revise os IDs dos movimentos de demonstração');
  await db.$transaction([
    db.regional.createMany({
      skipDuplicates: true,
      data: CONTRATOS_MOCK.map((c) => ({ codigo: c.cd_regional })),
    }),
    db.contrato.createMany({
      skipDuplicates: true,
      data: CONTRATOS_MOCK.map((c) => ({
        cd_contrato: c.cd_contrato,
        cd_categoria: c.cd_categoria,
        cd_regional: c.cd_regional,
        inicio: date(c.dt_inicio_orig),
        fim_original: date(c.dt_fim_orig),
        teto_inicial: c.vl_teto_inicial,
        observacao: c.ds_obs_juridica,
      })),
    }),
    db.evento.createMany({ skipDuplicates: true, data: eventos }),
    db.preco.createMany({
      skipDuplicates: true,
      data: LPU_MOCK.map((p) => ({
        ...p,
        dt_inicio_vigencia: date(p.dt_inicio_vigencia),
        dt_fim_vigencia: p.dt_fim_vigencia ? date(p.dt_fim_vigencia) : null,
      })),
    }),
    db.medicao.createMany({
      skipDuplicates: true,
      data: MEDICOES_MOCK.map((m) => ({
        ...m,
        dt_execucao_servico: date(m.dt_execucao_servico),
        dt_aprovacao_campo: date(m.dt_aprovacao_campo),
      })),
    }),
    db.movimento.createMany({
      skipDuplicates: true,
      data: FATURAS_MOCK.map((f, i) => ({
        ...f,
        id: ids[i],
        dt_emissao_nf: date(f.dt_emissao_nf),
      })),
    }),
    db.documento.createMany({
      skipDuplicates: true,
      data: ANEXOS_MOCK.map((a) => ({ ...a, dt_upload: date(a.dt_upload) })),
    }),
  ]);
} finally {
  await db.$disconnect();
}
