import { Prisma } from '@prisma/client';
import { consolidarTimeline } from './timeline.js';
import { resolveLpuVigente } from './audit-engine.js';

it('ordena os eventos e deixa os de início desconhecido no fim', () => {
  const base = { cd_contrato: 'C', valor: null, fim: null };
  const eventos = consolidarTimeline({
    inicio: new Date('2026-01-01'),
    fim_original: new Date('2026-12-31'),
    teto_inicial: new Prisma.Decimal('1000'),
    precos: [],
    eventos: [
      {
        ...base,
        id: '1',
        tipo: 'PRORROGACAO',
        inicio: null,
        fim: new Date('2027-02-01'),
      },
      {
        ...base,
        id: '2',
        tipo: 'ENCERRAMENTO',
        inicio: null,
        fim: new Date('2026-12-12'),
      },
      {
        ...base,
        id: '3',
        tipo: 'SUSPENSAO',
        inicio: new Date('2026-10-01'),
        fim: new Date('2026-11-01'),
      },
    ],
  });
  expect(eventos.map((e) => e.inicio)).toEqual([
    '2026-01-01',
    '2026-10-01',
    '2026-12-12',
    null,
  ]);
});

it('seleciona a versão correta com dois preços em aberto e outro item', () => {
  const base = {
    cd_contrato: 'C',
    cd_item_servico: 'A',
    vl_unitario: new Prisma.Decimal('10'),
    dt_fim_vigencia: null,
    nr_aditivo_origem: 'original',
    dt_inicio_vigencia: '01/01/2026',
  };
  const precos = [
    { ...base, id_seq: 1 },
    { ...base, id_seq: 2, dt_inicio_vigencia: '01/03/2026' },
    {
      ...base,
      id_seq: 3,
      cd_item_servico: 'B',
      dt_inicio_vigencia: '15/02/2026',
    },
  ];
  expect(resolveLpuVigente(precos, 'C', 'A', '15/02/2026')?.id_seq).toBe(1);
  expect(resolveLpuVigente(precos, 'C', 'A', '01/03/2026')?.id_seq).toBe(2);
  expect(resolveLpuVigente(precos, 'C', 'A', '31/12/2025')).toBeNull();
});
