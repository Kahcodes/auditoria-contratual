type Evento = {
  tipo: 'PRORROGACAO' | 'SUSPENSAO' | 'ENCERRAMENTO' | 'ADITIVO_FINANCEIRO';
  inicio: Date | null;
  fim: Date | null;
};
type ContratoTemporal = {
  observacao?: string;
  inicio: Date;
  fim_original: Date;
  eventos: Evento[];
};

// Datas de competência e dos eventos são DATE no banco, representadas em UTC.
export function resolverVigencia(contrato: ContratoTemporal) {
  let fim = contrato.fim_original;
  let corte: Date | null = null;
  // Texto livre pede conferência. Só eventos estruturados estabelecem datas.
  const texto = contrato.observacao ?? '';
  let incompleto =
    (/suspens[aã]o/i.test(texto) &&
      !contrato.eventos.some((e) => e.tipo === 'SUSPENSAO')) ||
    (/encerramento|rescis[aã]o/i.test(texto) &&
      !contrato.eventos.some((e) => e.tipo === 'ENCERRAMENTO'));
  const suspensoes: { inicio: Date; fim: Date | null }[] = [];
  for (const evento of contrato.eventos) {
    switch (evento.tipo) {
      case 'PRORROGACAO':
        if (!evento.fim) incompleto = true;
        else if (evento.fim > fim) fim = evento.fim;
        break;
      case 'ENCERRAMENTO': {
        const data = evento.inicio ?? evento.fim;
        if (!data) incompleto = true;
        else if (!corte || data < corte) corte = data;
        break;
      }
      case 'SUSPENSAO':
        if (!evento.inicio || (evento.fim && evento.fim < evento.inicio))
          incompleto = true;
        else suspensoes.push({ inicio: evento.inicio, fim: evento.fim });
        break;
    }
  }
  return (execucao: Date, emissao: Date) => {
    if (execucao < contrato.inicio) return 'ANTES_DO_INICIO';
    if (corte && execucao >= corte) return 'APOS_CORTE';
    if (
      suspensoes.some(
        (s) => execucao >= s.inicio && (!s.fim || execucao <= s.fim),
      )
    )
      return 'SUSPENSO';
    if (incompleto) return 'VIGENCIA_INDETERMINADA';
    if (execucao > fim) return 'PRAZO_EXPIRADO';
    if (corte && emissao >= corte) return 'FATURAMENTO_RESIDUAL';
    return 'VIGENTE';
  };
}
