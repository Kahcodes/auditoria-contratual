import { padrao } from './categoria.js';
import { Prisma } from '@prisma/client';
import type { ItemLpuOrigem, FaturaSapOrigem } from './source-tables.types.js';

// Dois NUMERIC(18,6) podem produzir até 36 dígitos significativos.
const Decimal = Prisma.Decimal.clone({
  precision: 48,
  rounding: Prisma.Decimal.ROUND_HALF_UP,
});
type Valor = Prisma.Decimal;
type Preco = Omit<ItemLpuOrigem, 'vl_unitario'> & { vl_unitario: Valor };
type Lancamento = Pick<FaturaSapOrigem, 'tp_movimento'> & {
  vl_total_movimento: Valor;
};
type Fatura = Pick<
  FaturaSapOrigem,
  'tp_movimento' | 'nr_doc_miro' | 'id_boletim_ref'
> & {
  vl_total_movimento: Valor;
  vl_unitario_cobrado: Valor;
  qtd_faturada: Valor;
};

export function precoFormatado(valor: Valor) {
  return valor.toFixed(Math.max(2, valor.decimalPlaces()));
}

/** Converte 'DD/MM/YYYY' para timestamp (meia-noite UTC) para comparação segura */
export function parseBrDate(dateStr: string): Date {
  const [day, month, year] = dateStr.split('/').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Resolve o preço unitário vigente da LPU na data de execução do serviço,
 * lidando com dt_fim_vigencia nula.
 */
export function resolveLpuVigente(
  itensLpu: Preco[],
  cdContrato: string,
  cdItemServico: string,
  dtExecucaoServico: string,
): Preco | null {
  const dataRef = parseBrDate(dtExecucaoServico).getTime();

  const candidatos = itensLpu
    .filter(
      (item) =>
        item.cd_contrato === cdContrato &&
        item.cd_item_servico === cdItemServico,
    )
    .filter((item) => {
      const inicio = parseBrDate(item.dt_inicio_vigencia).getTime();
      const fim = item.dt_fim_vigencia
        ? parseBrDate(item.dt_fim_vigencia).getTime()
        : Infinity; // Se NULL, continua valendo até um aditivo mais novo
      return dataRef >= inicio && dataRef <= fim;
    })
    // Ordena do início mais recente para o mais antigo (caso haja sobreposição)
    .sort(
      (a, b) =>
        parseBrDate(b.dt_inicio_vigencia).getTime() -
        parseBrDate(a.dt_inicio_vigencia).getTime(),
    );

  return candidatos[0] ?? null;
}

export function calcularTetoTotal(inicial: Valor, aditivos: Valor[]) {
  return aditivos.reduce(
    (total, valor) => total.plus(valor),
    new Decimal(inicial),
  );
}

export function valorLiquidoMovimento(f: Lancamento) {
  const valor = new Decimal(f.vl_total_movimento);
  return f.tp_movimento === 'ESTORNO' ? valor.negated() : valor;
}

export function calcularTotalLiquidoSap(faturas: Lancamento[]) {
  return faturas.reduce(
    (acc, f) => acc.plus(valorLiquidoMovimento(f)),
    new Decimal(0),
  );
}

// Uma instância por contrato, na ordem de emissão e ID do movimento.
export function criarAuditoriaDeContrato(regras = padrao) {
  const acumulados = new Map<string, Valor>();
  return (
    fatura: Fatura,
    medicao: Medicao | undefined,
    preco: PrecoAplicavel,
  ) => {
    const boletim = fatura.id_boletim_ref;
    const anterior = boletim ? acumulados.get(boletim) : undefined;
    const item = auditarFatura(fatura, medicao, preco, anterior, regras);
    if (boletim && item.qtd_acumulada !== null)
      acumulados.set(boletim, item.qtd_acumulada);
    return item;
  };
}

type Medicao = { pct_sla_atingido: Valor; qtd_medida: Valor };
type PrecoAplicavel = Pick<Preco, 'vl_unitario' | 'nr_aditivo_origem'> | null;

export function auditarFatura(
  fatura: Fatura,
  medicao: Medicao | undefined,
  lpuVigente: PrecoAplicavel,
  anterior: Valor = new Decimal(0),
  { metaSla } = padrao,
) {
  const alertas: string[] = [];

  const ehFatura = fatura.tp_movimento === 'FATURA';
  if (ehFatura && (!fatura.id_boletim_ref || !medicao)) {
    alertas.push('FATURA_SEM_BOLETIM_CAMPO');
  }

  if (ehFatura && medicao && medicao.pct_sla_atingido.lt(metaSla)) {
    alertas.push(
      `SLA_ABAIXO_META (${medicao.pct_sla_atingido.toString()}% < ${metaSla}%)`,
    );
  }

  const vlUnitarioEsperado = ehFatura
    ? (lpuVigente?.vl_unitario ?? null)
    : null;
  if (
    fatura.tp_movimento === 'FATURA' &&
    medicao &&
    fatura.id_boletim_ref &&
    !lpuVigente
  )
    alertas.push('LPU_NAO_ENCONTRADA');
  const divergenciaPreco =
    vlUnitarioEsperado !== null &&
    fatura.tp_movimento === 'FATURA' &&
    fatura.vl_unitario_cobrado.gt(vlUnitarioEsperado);

  if (divergenciaPreco) {
    alertas.push(
      `DIVERGENCIA_PRECO_LPU (Cobrado: R$ ${precoFormatado(fatura.vl_unitario_cobrado).replace('.', ',')} | Vigente: R$ ${precoFormatado(vlUnitarioEsperado).replace('.', ',')})`,
    );
  }

  const medida =
    fatura.tp_movimento === 'FATURA' && fatura.id_boletim_ref && medicao
      ? medicao.qtd_medida
      : null;
  const acumulada =
    medida === null ? null : new Decimal(anterior).plus(fatura.qtd_faturada);
  const restante =
    medida === null
      ? null
      : Decimal.max(0, new Decimal(medida).minus(anterior));
  const excesso =
    restante === null
      ? null
      : Decimal.max(0, new Decimal(fatura.qtd_faturada).minus(restante));
  if (excesso?.gt(0)) alertas.push('QUANTIDADE_ACIMA_MEDICAO');

  // O preço divergente incide apenas nas unidades cobertas pela medição.
  const cobrado = new Decimal(fatura.vl_unitario_cobrado);
  const calculado = ehFatura ? cobrado.times(fatura.qtd_faturada) : null;
  // O SAP registra centavos. Compare após arredondar o produto uma única vez.
  const diferencaSap = calculado
    ? new Decimal(fatura.vl_total_movimento).minus(calculado.toDecimalPlaces(2))
    : null;
  if (diferencaSap && !diferencaSap.isZero())
    alertas.push('DIVERGENCIA_TOTAL_MOVIMENTO');
  const coberta = new Decimal(fatura.qtd_faturada).minus(excesso ?? 0);
  const valorExcesso = cobrado.times(excesso ?? 0);
  const diferencaPreco =
    vlUnitarioEsperado !== null && fatura.tp_movimento === 'FATURA'
      ? cobrado.minus(vlUnitarioEsperado).times(coberta)
      : new Decimal(0);
  const diferencaTotal =
    vlUnitarioEsperado === null
      ? null
      : valorExcesso.plus(diferencaPreco).toDecimalPlaces(2);

  return {
    nr_doc_miro: fatura.nr_doc_miro,
    tp_movimento: fatura.tp_movimento,
    vl_unitario_cobrado: fatura.vl_unitario_cobrado,
    vl_unitario_vigente: vlUnitarioEsperado,
    nr_aditivo_vigente: ehFatura
      ? (lpuVigente?.nr_aditivo_origem ?? null)
      : null,
    qtd_faturada: fatura.qtd_faturada,
    qtd_coberta: medida === null ? null : coberta,
    total_esperado:
      medida !== null && vlUnitarioEsperado !== null
        ? coberta.times(vlUnitarioEsperado)
        : null,
    total_calculado: calculado,
    diferenca_sap: diferencaSap,
    meta_sla: String(metaSla),
    qtd_medida: medida,
    qtd_acumulada: acumulada,
    qtd_excedente: excesso,
    valor_excedente: valorExcesso.toDecimalPlaces(2),
    diferenca_total: diferencaTotal,
    possui_excecao: alertas.length > 0,
    alertas,
  };
}
