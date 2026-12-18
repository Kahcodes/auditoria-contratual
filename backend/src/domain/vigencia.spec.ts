import { resolverVigencia } from './vigencia.js';
const dia = (d: number) => new Date(Date.UTC(2026, 0, d));
const base = { inicio: dia(2), fim_original: dia(20) };
const verificar = resolverVigencia({
  ...base,
  eventos: [
    { tipo: 'PRORROGACAO', inicio: null, fim: dia(28) },
    { tipo: 'SUSPENSAO', inicio: dia(5), fim: dia(8) },
    { tipo: 'ENCERRAMENTO', inicio: dia(25), fim: null },
  ],
});
it.each([
  [1, 2, 'ANTES_DO_INICIO'],
  [2, 3, 'VIGENTE'],
  [5, 9, 'SUSPENSO'],
  [8, 9, 'SUSPENSO'],
  [9, 9, 'VIGENTE'],
  [22, 23, 'VIGENTE'],
  [24, 30, 'FATURAMENTO_RESIDUAL'],
  [25, 26, 'APOS_CORTE'],
  [26, 30, 'APOS_CORTE'],
] as const)(
  'execução dia %i e emissão dia %i resulta em %s',
  (execucao, emissao, status) => {
    expect(verificar(dia(execucao), dia(emissao))).toBe(status);
  },
);
it('considera o fim original inclusivo e usa a execução', () => {
  const avaliar = resolverVigencia({ ...base, eventos: [] });
  expect(avaliar(dia(20), dia(29))).toBe('VIGENTE');
  expect(avaliar(dia(21), dia(29))).toBe('PRAZO_EXPIRADO');
});
it('trata suspensão aberta e evento incompleto', () => {
  const avaliar = (inicio: Date | null) =>
    resolverVigencia({
      ...base,
      eventos: [{ tipo: 'SUSPENSAO', inicio, fim: null }],
    });
  expect(avaliar(dia(10))(dia(18), dia(19))).toBe('SUSPENSO');
  expect(avaliar(null)(dia(18), dia(19))).toBe('VIGENCIA_INDETERMINADA');
});

it.each(['Suspensão em janeiro', 'Termo de encerramento'])(
  'pede revisão sem deduzir o corte de %s',
  (observacao) => {
    const verificarTexto = resolverVigencia({
      ...base,
      eventos: [],
      observacao,
    });
    expect(verificarTexto(dia(10), dia(11))).toBe('VIGENCIA_INDETERMINADA');
  },
);
