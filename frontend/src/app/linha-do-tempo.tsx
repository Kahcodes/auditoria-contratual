import { moeda } from './moeda';

export type Movimento = {
  movimento_id: string;
  nr_doc_miro: string;
  tp_movimento: 'FATURA' | 'ESTORNO';
  dt_execucao_servico: string | null;
  dt_emissao_nf: string;
  cd_item_servico: string | null;
  preco_vigente_id: number | null;
  vigencia: string | null;
};

const tipos = {
  CONTRATO_ORIGINAL: 'Contrato original',
  ADITIVO_FINANCEIRO: 'Aditivo financeiro',
  PRORROGACAO: 'Prorrogação de prazo',
  SUSPENSAO: 'Suspensão',
  ENCERRAMENTO: 'Encerramento antecipado',
  LPU: 'Preço unitário',
};
export type Evento = {
  id: string;
  tipo: keyof typeof tipos;
  inicio: string | null;
  fim: string | null;
  valor: string | null;
  item?: string;
  origem?: string;
  preco_id?: number;
};
const situacoes: Record<string, string> = {
  VIGENTE: 'Contrato vigente na execução',
  FATURAMENTO_RESIDUAL: 'Faturamento residual permitido pelo prazo',
  ANTES_DO_INICIO: 'Execução anterior ao contrato',
  SUSPENSO: 'Suspenso na execução',
  APOS_CORTE: 'Execução a partir do corte',
  PRAZO_EXPIRADO: 'Prazo expirado na execução',
  VIGENCIA_INDETERMINADA: 'Vigência pendente de revisão',
};

function data(iso: string) {
  return iso.split('-').reverse().join('/');
}

function descricao(e: Evento) {
  if (e.tipo === 'ENCERRAMENTO') return 'Primeiro dia impedido';
  if (e.tipo === 'PRORROGACAO')
    return e.fim ? 'Novo prazo até ' + data(e.fim) : 'Prazo pendente';
  if (e.fim) return 'Até ' + data(e.fim);
  if (e.tipo === 'SUSPENSAO' || e.tipo === 'LPU') return 'Fim em aberto';
  return null;
}

export function LinhaDoTempo({
  eventos,
  movimentos,
  selecionado: m,
  selecionar,
}: {
  eventos: Evento[];
  movimentos: Movimento[];
  selecionado?: Movimento;
  selecionar: (id: string) => void;
}) {
  const execucao = m?.tp_movimento === 'FATURA' ? m.dt_execucao_servico : null;
  const regular =
    m?.vigencia === 'VIGENTE' || m?.vigencia === 'FATURAMENTO_RESIDUAL';
  const visiveis = eventos.filter(
    (e) => e.tipo !== 'LPU' || !execucao || e.item === m?.cd_item_servico,
  );
  return (
    <section
      aria-label="Linha do tempo jurídica"
      className="rounded-xl border border-slate-800 bg-slate-900 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Linha do tempo jurídica</h2>
        {m && (
          <select
            aria-label="Movimento para análise"
            value={m.movimento_id}
            onChange={(e) => selecionar(e.target.value)}
            className="max-w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs"
          >
            {movimentos.map((f, i) => (
              <option key={f.movimento_id} value={f.movimento_id}>
                {i + 1} · {f.nr_doc_miro} ·{' '}
                {f.tp_movimento === 'ESTORNO'
                  ? 'Estorno'
                  : (f.dt_execucao_servico ?? 'Sem boletim')}
              </option>
            ))}
          </select>
        )}
      </div>
      <div aria-live="polite" className="my-4 text-sm text-slate-300">
        {execucao && m ? (
          <>
            <p>
              Execução <strong className="text-white">{execucao}</strong> ·
              Emissão {m.dt_emissao_nf} · {m.cd_item_servico}
            </p>
            <p className={regular ? 'text-emerald-300' : 'text-amber-300'}>
              {situacoes[m.vigencia ?? '']}
            </p>
            {m.preco_vigente_id === null && (
              <p className="text-amber-300">
                Sem preço aplicável nesta competência.
              </p>
            )}
          </>
        ) : !m ? (
          'Sem movimentos para comparar.'
        ) : m.tp_movimento === 'ESTORNO' ? (
          'Estorno financeiro. A comparação de preços não se aplica.'
        ) : (
          'Sem boletim de campo. A competência ainda não foi identificada.'
        )}
      </div>
      <ol className="ml-1 border-l border-slate-700 pl-5">
        {visiveis.map((e) => {
          const ativo = Boolean(
            execucao && e.tipo === 'LPU' && e.preco_id === m?.preco_vigente_id,
          );
          const posterior =
            execucao &&
            e.inicio &&
            e.inicio > execucao.split('/').reverse().join('-');
          return (
            <li
              key={e.id}
              aria-current={ativo ? 'step' : undefined}
              className={`relative my-2 grid gap-1 rounded-lg border p-3 text-xs sm:grid-cols-[9rem_1fr_auto] ${ativo ? 'border-emerald-500/60 bg-emerald-500/10' : 'border-slate-800 bg-slate-950/50'}`}
            >
              <span
                aria-hidden
                className={`absolute -left-[26px] top-4 h-2.5 w-2.5 rounded-full ${ativo ? 'bg-emerald-400' : 'bg-slate-500'}`}
              />
              <span className="text-slate-300">
                {e.inicio ? data(e.inicio) : 'Início não informado'}
              </span>
              <div>
                <strong>
                  {e.tipo === 'LPU'
                    ? e.origem?.replaceAll('_', ' ') + ' · ' + e.item
                    : tipos[e.tipo]}
                </strong>
                <p className="text-slate-400">{descricao(e)}</p>
                {ativo ? (
                  <p className="font-semibold text-emerald-300">
                    {regular
                      ? 'Preço vigente na competência'
                      : 'Referência de preço · conferir vigência jurídica'}
                  </p>
                ) : posterior ? (
                  <p className="text-indigo-300">Posterior à execução</p>
                ) : null}
              </div>
              {e.valor !== null && (
                <span className="font-mono text-sm">
                  {e.tipo === 'CONTRATO_ORIGINAL' && 'Teto '}R$ {moeda(e.valor)}
                  {e.tipo === 'LPU' && ' / un.'}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
