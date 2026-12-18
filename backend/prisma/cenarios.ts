// Dados opcionais de demonstração. Eventos transcritos do texto do GED.
import { PrismaClient } from '@prisma/client';
import { url } from './database.js';
const db = new PrismaClient({ datasourceUrl: url });
const cd_contrato = 'DEMO-JURIDICO';
const dia = (d: number) => new Date(Date.UTC(2026, 0, d));
const observacao =
  'Suspensão de 05/01/2026 a 08/01/2026, inclusive. Encerramento em 25/01/2026. Admite-se faturamento residual de serviços anteriores ao corte.';
try {
  await db.$transaction(async (tx) => {
    if (await tx.contrato.findUnique({ where: { cd_contrato } })) return;
    await tx.contrato.create({
      data: {
        cd_contrato,
        cd_regional: 'CENTRO-OESTE',
        cd_categoria: 'MANUTENCAO_EQUIP',
        inicio: dia(1),
        fim_original: dia(31),
        teto_inicial: 5000,
        observacao,
        documentos: {
          create: {
            id_anexo: 'GED-DEMO',
            tp_documento: 'TERMO_ENCERRAMENTO',
            nm_arquivo: 'Termo demonstrativo',
            dt_upload: dia(25),
            conteudo_extraido_txt: observacao,
          },
        },
        eventos: {
          create: [
            { tipo: 'SUSPENSAO', inicio: dia(5), fim: dia(8) },
            { tipo: 'ENCERRAMENTO', inicio: dia(25) },
          ],
        },
        precos: {
          create: {
            id_seq: 90001,
            cd_item_servico: 'S1',
            vl_unitario: 100,
            dt_inicio_vigencia: dia(1),
            nr_aditivo_origem: 'Original',
          },
        },
      },
    });
    for (const d of [6, 24, 25, 26]) {
      const id_boletim_ref = d === 26 ? null : 'B-' + d;
      if (id_boletim_ref)
        await tx.medicao.create({
          data: {
            cd_contrato,
            id_boletim: id_boletim_ref,
            cd_item_servico: 'S1',
            dt_execucao_servico: dia(d),
            dt_aprovacao_campo: dia(d),
            qtd_medida: 1,
            pct_sla_atingido: 99,
          },
        });
      await tx.movimento.create({
        data: {
          id: 'juridico-' + d,
          cd_contrato,
          id_boletim_ref,
          nr_doc_miro: 'DEMO-' + d,
          tp_movimento: 'FATURA',
          dt_emissao_nf: dia(27),
          qtd_faturada: 1,
          vl_unitario_cobrado: 100,
          vl_total_movimento: d === 25 ? 120 : 100,
        },
      });
    }
  });
} finally {
  await db.$disconnect();
}
