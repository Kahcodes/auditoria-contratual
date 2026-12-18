'use client';

import { LinhaDoTempo } from './linha-do-tempo';
import { Memoria } from './memoria';
import { Evidencia } from './evidencia';
import { Minuta, type Rascunho } from './minuta';
import { Assistente } from './assistente';
import type { Auditoria, Contrato, Consulta, Pendencia } from './tipos';
import { moeda } from './moeda';
import { Alerta } from './alerta';
import { useEffect, useState, useCallback } from 'react';

const API_URL = '/api';

const mensagens: Record<string, string> = {
  DIVERGENCIA_PRECO_LPU: 'Preço acima da LPU',
  SLA_ABAIXO_META: 'SLA abaixo da meta',
  ANTES_DO_INICIO: 'Serviço executado antes do início do contrato',
  APOS_CORTE: 'Serviço executado a partir do corte de encerramento',
  SUSPENSO: 'Serviço executado durante a suspensão',
  PRAZO_EXPIRADO: 'Serviço executado após o fim do prazo contratual',
  VIGENCIA_INDETERMINADA: 'Revise as datas dos eventos jurídicos',
  LPU_NAO_ENCONTRADA:
    'Sem preço vigente na execução. Diferença total pendente.',
  FATURA_SEM_BOLETIM_CAMPO: 'Sem boletim de campo. Validação pendente.',
  QUANTIDADE_ACIMA_MEDICAO: 'Quantidade faturada acima da medição',
};

type Session = {
  token: string;
  login: string;
  regional: string;
  papel: 'LEITOR' | 'AUDITOR';
};

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const logout = useCallback(() => setSession(null), []);
  if (session) return <CockpitAuditoria session={session} logout={logout} />;

  return (
    <main className="login-shell">
      <form
        className="login-card"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setBusy(true);
          setError('');
          try {
            const response = await fetch('/api/auth/login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.fromEntries(data)),
            });
            if (response.status === 401)
              return setError('Usuário ou senha inválidos.');
            if (!response.ok) throw new Error();
            setSession(await response.json());
          } catch {
            setError('Não foi possível conectar ao servidor.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1 className="text-xl font-bold">Auditoria Contratual</h1>
        <label className="block">
          Usuário
          <input
            name="login"
            autoComplete="username"
            required
            className="mt-2 block w-full rounded bg-slate-950 p-3"
          />
        </label>
        <label className="block">
          Senha
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="mt-2 block w-full rounded bg-slate-950 p-3"
          />
        </label>
        {error && (
          <p role="alert" className="text-rose-300">
            {error}
          </p>
        )}
        <button
          disabled={busy}
          className="w-full rounded bg-emerald-400 p-3 font-bold text-slate-950"
        >
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </main>
  );
}

function CockpitAuditoria({
  session,
  logout,
}: {
  session: Session;
  logout: () => void;
}) {
  const request = useCallback(
    async (url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      headers.set('Authorization', 'Bearer ' + session.token);
      const response = await fetch(url, { ...init, headers });
      if (response.status === 401) logout();
      return response;
    },
    [session.token, logout],
  );
  const [selecao, escolher] = useState<{
    contrato: string;
    movimento?: string;
    codigo?: string;
  }>();
  const [rascunhos, guardar] = useState<Record<string, Rascunho>>({});
  const [revisao, atualizar] = useState(0);
  const [filtro, filtrar] = useState('');
  const [pendentes, alternar] = useState(false);
  const contratos = useDados<Contrato[]>(request, '/contracts', revisao);
  const fila = useDados<Pendencia[]>(request, '/contracts/exceptions', revisao);
  const id = selecao?.contrato ?? contratos.dados?.[0]?.cd_contrato;
  const consulta = useDados<Auditoria>(
    request,
    id ? '/contracts/' + encodeURIComponent(id) + '/audit' : null,
    revisao,
  );
  const audit = consulta.dados;
  const movimentos = audit?.faturas_auditadas ?? [];
  const f =
    movimentos.find((m) => m.movimento_id === selecao?.movimento) ??
    movimentos.find(
      (m) => m.tp_movimento === 'FATURA' && m.dt_execucao_servico,
    ) ??
    movimentos[0];
  const alerta =
    f?.excecoes.find((a) => a.codigo === selecao?.codigo) ??
    f?.excecoes.find((a) => a.codigo === 'DIVERGENCIA_PRECO_LPU') ??
    f?.excecoes[0];
  const lista = fila.dados?.filter(
    (a) =>
      (!pendentes || !a.decisao) &&
      [a.cd_contrato, a.nr_doc_miro, mensagens[a.codigo] ?? a.mensagem]
        .join(' ')
        .toLowerCase()
        .includes(filtro.trim().toLowerCase()),
  );
  const c = audit?.contrato;
  const chaveMinuta = JSON.stringify([id, f?.movimento_id, alerta?.codigo]);
  const recarregar = () => atualizar((x) => x + 1);
  async function salvar(acao: 'APROVAR' | 'REJEITAR', motivo?: string) {
    if (!id || !f || !alerta) return;
    const res = await request(
      '/api/contracts/' + encodeURIComponent(id) + '/decisions',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movimento_id: f.movimento_id,
          codigo: alerta.codigo,
          acao,
          motivo,
        }),
      },
    );
    if (!res.ok && res.status !== 409) throw new Error();
    recarregar();
  }
  const erro = (
    <div role="alert" className="painel">
      Falha ao carregar os dados.{' '}
      <button onClick={recarregar} className="underline">
        Tentar novamente
      </button>
    </div>
  );
  return (
    <>
      <header className="topo">
        <div className="limite flex flex-wrap items-center justify-between gap-3">
          <div className="marca">
            <span className="marca-simbolo" aria-hidden>
              <svg width="17" height="17" viewBox="0 0 32 34">
                <path d="M3 3H21L29 11V31H3Z" fill="none" stroke="currentColor" strokeWidth="2.4" />
                <path d="M20 3V12H29M9 20l5 5 9-10" fill="none" stroke="currentColor" strokeWidth="2.4" />
              </svg>
            </span>
            <span>Auditoria<span className="marca-suave">Contratual</span></span>
          </div>
          <nav className="nav-principal" aria-label="Navegação principal">
            <button className="nav-item ativo" type="button">Visão geral</button>
            <button className="nav-item" type="button">Alertas</button>
            <button className="nav-item" type="button">Contratos</button>
          </nav>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="selo">{session.regional}</span>
            <span className="usuario">{session.login}<small>{session.papel}</small></span>
            <button className="botao-sair" onClick={logout} aria-label="Sair">
              Sair
            </button>
          </div>
        </div>
      </header>
      <main className="limite grade">
        <aside className="min-w-0 space-y-5">
          <section className="painel painel-lateral">
          <label className="block">
            <span className="rotulo">Contrato</span>
            <select
              className="campo mt-2 w-full"
              value={id ?? ''}
              onChange={(e) => escolher({ contrato: e.target.value })}
            >
              {contratos.dados?.map((x) => (
                <option key={x.cd_contrato}>{x.cd_contrato}</option>
              ))}
            </select>
          </label>
          <div className="mt-5">
            <h2>
              Fila regional{' '}
              <span className="selo">
                {fila.dados?.filter((a) => !a.decisao).length ?? '…'} pendentes
              </span>
            </h2>
            <input
              type="search"
              aria-label="Filtrar alertas"
              placeholder="Contrato, MIRO ou alerta"
              className="campo mt-3 w-full"
              value={filtro}
              onChange={(e) => filtrar(e.target.value)}
            />
            <label className="my-3 flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={pendentes}
                onChange={(e) => alternar(e.target.checked)}
              />
              Somente pendentes
            </label>
            <div className="space-y-2 max-h-80 overflow-y-auto lg:max-h-[60vh]">
              {fila.erro ? (
                erro
              ) : !lista ? (
                <p>Carregando fila…</p>
              ) : !lista.length ? (
                <p className="sub">Nenhum alerta encontrado.</p>
              ) : (
                lista.map((a) => (
                  <button
                    className="linha"
                    key={a.movimento_id + ':' + a.codigo}
                    aria-pressed={
                      a.movimento_id === f?.movimento_id &&
                      a.codigo === alerta?.codigo
                    }
                    onClick={() =>
                      escolher({
                        contrato: a.cd_contrato,
                        movimento: a.movimento_id,
                        codigo: a.codigo,
                      })
                    }
                  >
                    <span className="text-xs text-slate-400">
                      {a.cd_contrato} · {a.nr_doc_miro}
                    </span>
                    <strong className="block my-1">
                      {mensagens[a.codigo] ?? a.mensagem}
                    </strong>
                    <span
                      className={a.decisao ? 'text-teal-300' : 'text-amber-300'}
                    >
                      {!a.decisao
                        ? '● Pendente'
                        : a.decisao.acao === 'APROVAR'
                          ? 'Aprovado'
                          : 'Rejeitado'}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
          </section>
        </aside>
        <div className="min-w-0 space-y-5">
          {contratos.erro || consulta.erro ? (
            erro
          ) : !contratos.dados?.length && contratos.dados ? (
            <p>Sem contratos nesta regional.</p>
          ) : !audit || !c ? (
            <p role="status">Carregando auditoria…</p>
          ) : (
            <>
              <section className="cabecalho-cockpit">
                <div>
                  <span className="rotulo">Visão geral</span>
                  <h1>Bom dia, <strong>{session.login}</strong></h1>
                  <p>Auditoria contratual em um único lugar.</p>
                </div>
                <div className="cabecalho-contrato">
                  <span>{c.cd_categoria.replaceAll('_', ' ')}</span>
                  <strong>{c.cd_contrato}</strong>
                </div>
              </section>
              <dl className="indicadores">
                {[
                  ['Teto atualizado', c.teto_atualizado],
                  ['Líquido SAP', c.total_liquido_sap],
                  ['Saldo disponível', c.saldo_real],
                ].map(([nome, valor]) => (
                  <div key={nome}>
                    <dt>{nome}</dt>
                    <dd>R$ {moeda(valor)}</dd>
                  </div>
                ))}
              </dl>
              <LinhaDoTempo
                eventos={audit.timeline_juridica}
                movimentos={movimentos}
                selecionado={f}
                selecionar={(movimento) =>
                  escolher({ contrato: c.cd_contrato, movimento })
                }
              />
              {f && (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2>{f.nr_doc_miro}</h2>
                    {f.excecoes.map((a) => (
                      <button
                        className="campo"
                        key={a.codigo}
                        aria-pressed={alerta?.codigo === a.codigo}
                        onClick={() =>
                          escolher({
                            contrato: c.cd_contrato,
                            movimento: f.movimento_id,
                            codigo: a.codigo,
                          })
                        }
                      >
                        {mensagens[a.codigo] ?? a.mensagem}
                      </button>
                    ))}
                    {!alerta && (
                      <span className="sub">Sem alertas neste movimento</span>
                    )}
                  </div>
                  <div className="grid items-start gap-4 xl:grid-cols-2">
                    <div className="min-w-0 space-y-4">
                      <Memoria f={f} />
                      {alerta && (
                        <section className="painel">
                          <h2 className="mb-3">Decisão do auditor</h2>
                          <Alerta
                            key={f.movimento_id + alerta.codigo}
                            alerta={alerta}
                            titulo={mensagens[alerta.codigo] ?? alerta.mensagem}
                            auditor={session.papel === 'AUDITOR'}
                            salvar={salvar}
                          />
                        </section>
                      )}
                    </div>
                    <div className="min-w-0 space-y-4">
                      <Evidencia
                        docs={audit.anexos_juridicos}
                        f={f}
                        codigo={alerta?.codigo}
                      />
                      {alerta &&
                        session.papel === 'AUDITOR' &&
                        alerta.decisao?.acao !== 'REJEITAR' && (
                          <Minuta
                            key={'minuta-' + chaveMinuta}
                            id={c.cd_contrato}
                            movimento={f.movimento_id}
                            codigo={alerta.codigo}
                            modo={audit.ai_mode}
                            request={request}
                            rascunho={rascunhos[chaveMinuta]}
                            alterar={(valor) =>
                              guardar((anteriores) => ({
                                ...anteriores,
                                [chaveMinuta]: valor,
                              }))
                            }
                          />
                        )}
                      <Assistente
                        key={JSON.stringify([
                          c.cd_contrato,
                          f.movimento_id,
                          alerta?.codigo,
                        ])}
                        modo={audit.ai_mode}
                        movimento={f.movimento_id}
                        codigo={alerta?.codigo}
                        id={c.cd_contrato}
                        request={request}
                      />
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}

function useDados<T>(
  request: Consulta,
  caminho: string | null,
  revisao: number,
): { dados?: T; erro?: boolean } {
  const chave = caminho + '#' + revisao;
  const [estado, definir] = useState<{
    chave: string;
    dados?: T;
    erro?: boolean;
  }>();
  useEffect(() => {
    if (!caminho) return;
    const controller = new AbortController();
    const limite = setTimeout(() => controller.abort('timeout'), 15000);
    request(API_URL + caminho, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const dados: T = await res.json();
        controller.signal.throwIfAborted();
        definir({ chave, dados });
      })
      .catch(() => {
        if (
          !controller.signal.aborted ||
          controller.signal.reason === 'timeout'
        )
          definir({ chave, erro: true });
      })
      .finally(() => clearTimeout(limite));
    return () => {
      clearTimeout(limite);
      controller.abort();
    };
  }, [request, caminho, chave]);
  return estado?.chave === chave ? estado : {};
}
