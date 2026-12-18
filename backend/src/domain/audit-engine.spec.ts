import { Prisma } from '@prisma/client';
import {
  auditarFatura,
  criarAuditoriaDeContrato,
  calcularTetoTotal,
  calcularTotalLiquidoSap,
} from './audit-engine.js';

const decimal = (valor: string) => new Prisma.Decimal(valor);

it('soma centavos e desconta estornos sem resíduo binário', () => {
  const teto = calcularTetoTotal(decimal('0.1'), [decimal('0.2')]);
  const liquido = calcularTotalLiquidoSap([
    { tp_movimento: 'FATURA', vl_total_movimento: decimal('0.40') },
    { tp_movimento: 'ESTORNO', vl_total_movimento: decimal('0.10') },
  ]);
  expect(teto.toString()).toBe('0.3');
  expect(teto.minus(liquido).isZero()).toBe(true);
});
it('preserva centavos além do limite de inteiros seguros do JavaScript', () => {
  const teto = calcularTetoTotal(decimal('9999999999999999.98'), [
    decimal('0.01'),
  ]);
  expect(teto.toFixed(2)).toBe('9999999999999999.99');
});

it.each([
  ['2.005', '1', '1', '1.01'],
  ['1', '2.005', '1', '-1.01'],
  ['1.004999', '1', '1', '0.00'],
  ['1.004', '1', '3', '0.01'],
  ['1.000001', '1', '5000.000001', '0.01'],
  [
    '999999999999.999999',
    '0',
    '999999999999.999999',
    '999999999999999998000000.00',
  ],
])(
  'arredonda (%s - %s) × %s somente no total',
  (cobrado, vigente, qtd, esperado) => {
    const item = auditarFatura(
      {
        nr_doc_miro: 'M',
        tp_movimento: 'FATURA',
        id_boletim_ref: 'B',
        vl_unitario_cobrado: decimal(cobrado),
        vl_total_movimento: decimal(cobrado).times(qtd).toDecimalPlaces(2),
        qtd_faturada: decimal(qtd),
      },
      { pct_sla_atingido: decimal('98'), qtd_medida: decimal(qtd) },
      { vl_unitario: decimal(vigente), nr_aditivo_origem: 'A' },
    );
    expect(item.diferenca_total?.toFixed(2)).toBe(esperado);
  },
);

const medicao = { qtd_medida: decimal('10'), pct_sla_atingido: decimal('99') };
const preco = { vl_unitario: decimal('100'), nr_aditivo_origem: 'A' };
function fatura(qtd: string, valor = '100', boletim = 'B') {
  return {
    nr_doc_miro: 'M',
    tp_movimento: 'FATURA' as const,
    id_boletim_ref: boletim,
    qtd_faturada: decimal(qtd),
    vl_total_movimento: decimal(valor).times(qtd).toDecimalPlaces(2),
    vl_unitario_cobrado: decimal(valor),
  };
}

it('distribui somente o excesso novo entre parcelas do mesmo boletim e MIRO', () => {
  const auditar = criarAuditoriaDeContrato();
  expect(auditar(fatura('6'), medicao, preco).alertas).toEqual([]);
  expect(auditar(fatura('10', '100', 'outro'), medicao, preco).alertas).toEqual(
    [],
  );
  const segunda = auditar(fatura('5'), medicao, preco);
  expect(segunda.qtd_acumulada?.toFixed()).toBe('11');
  expect(segunda.qtd_excedente?.toFixed()).toBe('1');
  expect(segunda.diferenca_total?.toFixed(2)).toBe('100.00');
  expect(segunda.alertas).toEqual(['QUANTIDADE_ACIMA_MEDICAO']);
  expect(auditar(fatura('2'), medicao, preco).qtd_excedente?.toFixed()).toBe(
    '2',
  );
});
it('separa preço nas unidades medidas e cobrança integral das excedentes', () => {
  const item = auditarFatura(fatura('15', '120'), medicao, preco);
  expect(item.valor_excedente.toFixed(2)).toBe('600.00');
  expect(item.diferenca_total?.toFixed(2)).toBe('800.00');
  expect(item.alertas).toHaveLength(2);
});
it('soma parcelas fracionárias sem incluir estorno', () => {
  const auditar = criarAuditoriaDeContrato();
  auditar(fatura('0.1'), medicao, preco);
  expect(
    auditar({ ...fatura('5'), tp_movimento: 'ESTORNO' }, medicao, preco)
      .qtd_acumulada,
  ).toBeNull();
  expect(auditar(fatura('9.9'), medicao, preco).alertas).toEqual([]);
  expect(
    auditar(fatura('0.000001'), medicao, preco).qtd_excedente?.toFixed(),
  ).toBe('0.000001');
});
it('não presume medição zero quando falta boletim', () => {
  const item = auditarFatura(
    { ...fatura('2'), id_boletim_ref: null },
    undefined,
    null,
  );
  expect(item.qtd_excedente).toBeNull();
  expect(item.alertas).toEqual(['FATURA_SEM_BOLETIM_CAMPO']);
});
it('detecta excedente mesmo sem preço de referência', () => {
  const item = auditarFatura(fatura('11'), medicao, null);
  expect(item.alertas).toContain('QUANTIDADE_ACIMA_MEDICAO');
  expect(item.valor_excedente.toFixed(2)).toBe('100.00');
});

it('sinaliza a falta de preço mesmo sem excesso e com SLA adequado', () => {
  const item = auditarFatura(fatura('10'), medicao, null);
  expect(item.possui_excecao).toBe(true);
  expect(item.alertas).toEqual(['LPU_NAO_ENCONTRADA']);
  expect(item.diferenca_total).toBeNull();
  expect(item.vl_unitario_vigente).toBeNull();
});

it('não aplica regras de fatura a estornos com ou sem medição', () => {
  const movimento = {
    ...fatura('20', '120'),
    tp_movimento: 'ESTORNO' as const,
  };
  const item = auditarFatura(
    movimento,
    { ...medicao, pct_sla_atingido: decimal('80') },
    preco,
  );
  expect(item.alertas).toEqual([]);
  expect(item.vl_unitario_vigente).toBeNull();
  expect(
    auditarFatura({ ...movimento, id_boletim_ref: null }, undefined, null)
      .alertas,
  ).toEqual([]);
});

it('aplica a meta da categoria sem alterar o padrão dos demais contratos', () => {
  const especial = criarAuditoriaDeContrato({ metaSla: 99.5 });
  const comum = criarAuditoriaDeContrato();
  expect(especial(fatura('1'), medicao, preco).alertas).toEqual([
    'SLA_ABAIXO_META (99% < 99.5%)',
  ]);
  expect(comum(fatura('1'), medicao, preco).alertas).toEqual([]);
});

it.each([
  ['1500', '250.00'],
  ['1200', '-50.00'],
])('separa lançamento SAP de %s da diferença contratual', (total, delta) => {
  const item = auditarFatura(
    { ...fatura('5', '250'), vl_total_movimento: decimal(total) },
    medicao,
    { ...preco, vl_unitario: decimal('250') },
  );
  expect(item.diferenca_sap?.toFixed(2)).toBe(delta);
  expect(item.diferenca_total?.isZero()).toBe(true);
  expect(item.alertas).toEqual(['DIVERGENCIA_TOTAL_MOVIMENTO']);
});
it('compara o produto arredondado a centavos mesmo sem boletim', () => {
  const item = auditarFatura(
    {
      ...fatura('1', '2.005'),
      vl_total_movimento: decimal('2.01'),
      id_boletim_ref: null,
    },
    undefined,
    null,
  );
  expect(item.alertas).toEqual(['FATURA_SEM_BOLETIM_CAMPO']);
});
