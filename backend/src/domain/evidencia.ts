export function relacionado(
  texto: string,
  item: string | null,
  codigo: string,
) {
  if (codigo === 'SLA_ABAIXO_META')
    return /\bSLA\b|nível de serviço/i.test(texto);
  if (codigo === 'SUSPENSO') return /suspens/i.test(texto);
  if (codigo === 'APOS_CORTE') return /encerramento/i.test(texto);
  if (['PRAZO_EXPIRADO', 'ANTES_DO_INICIO'].includes(codigo))
    return /vigência|prorroga/i.test(texto);
  return (
    [
      'DIVERGENCIA_PRECO_LPU',
      'QUANTIDADE_ACIMA_MEDICAO',
      'LPU_NAO_ENCONTRADA',
    ].includes(codigo) &&
    !!item &&
    texto
      .toUpperCase()
      .split(/[^\p{L}\d_-]+/u)
      .includes(item.toUpperCase())
  );
}
