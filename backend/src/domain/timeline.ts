import type { Contrato, Evento, Preco } from '@prisma/client';
import { precoFormatado } from './audit-engine.js';

type Fonte = Pick<Contrato, 'inicio' | 'fim_original' | 'teto_inicial'> & {
  eventos: Evento[];
  precos: Preco[];
};

function dia(data: Date | null) {
  return data?.toISOString().slice(0, 10) ?? null;
}

export function consolidarTimeline(c: Fonte) {
  const original = {
    id: 'original',
    tipo: 'CONTRATO_ORIGINAL' as const,
    inicio: dia(c.inicio),
    fim: dia(c.fim_original),
    valor: c.teto_inicial.toFixed(2),
  };
  const eventos = c.eventos.map((e) => ({
    id: 'evento-' + e.id,
    tipo: e.tipo,
    inicio: dia(e.tipo === 'ENCERRAMENTO' ? (e.inicio ?? e.fim) : e.inicio),
    fim: dia(e.fim),
    valor: e.valor?.toFixed(2) ?? null,
  }));
  const precos = c.precos.map((p) => ({
    id: 'lpu-' + p.id_seq,
    tipo: 'LPU' as const,
    inicio: dia(p.dt_inicio_vigencia),
    fim: dia(p.dt_fim_vigencia),
    valor: precoFormatado(p.vl_unitario),
    item: p.cd_item_servico,
    origem: p.nr_aditivo_origem,
    preco_id: p.id_seq,
  }));
  // Datas de upload e de término não comprovam o início de um aditivo.
  return [original, ...eventos, ...precos].sort((a, b) => {
    const ordem = (a.inicio ?? '').localeCompare(b.inicio ?? '');
    if (a.inicio === null && b.inicio !== null) return 1;
    if (b.inicio === null && a.inicio !== null) return -1;
    return (
      ordem ||
      (a.id === 'original'
        ? -1
        : b.id === 'original'
          ? 1
          : a.id.localeCompare(b.id))
    );
  });
}
