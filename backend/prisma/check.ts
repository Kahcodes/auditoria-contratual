import { PrismaClient } from '@prisma/client';
import assert from 'node:assert/strict';
import { url } from './database.js';

const db = new PrismaClient({ datasourceUrl: url });
try {
  for (const [cd_contrato, esperado, n] of [
    ['CT-2026-001', 59000, 2],
    ['CT-2026-002', 78750, 1],
  ] as const) {
    const c = await db.contrato.findUniqueOrThrow({
      where: { cd_contrato },
      include: {
        eventos: true,
        movimentos: { include: { medicao: true } },
        precos: true,
        documentos: true,
        medicoes: true,
      },
    });
    assert.equal(c.movimentos.length, n);
    assert.equal(c.precos.length, n);
    assert.equal(c.documentos.length, 1);
    assert.equal(c.medicoes.length, 1);
    assert.equal(c.eventos.length, 1);
    let saldo = c.teto_inicial;
    for (const e of c.eventos) saldo = saldo.plus(e.valor ?? 0);
    for (const m of c.movimentos) {
      if (m.tp_movimento === 'FATURA')
        assert.equal(m.medicao?.cd_contrato, cd_contrato);
      saldo =
        m.tp_movimento === 'ESTORNO'
          ? saldo.plus(m.vl_total_movimento)
          : saldo.minus(m.vl_total_movimento);
    }
    assert(saldo.equals(esperado));
    console.log(cd_contrato, 'saldo', saldo.toFixed(2));
  }
} finally {
  await db.$disconnect();
}
