'use client';

import { LinhaDoTempo } from './linha-do-tempo';
import { Memoria } from './memoria';
import { Evidencia } from './evidencia';
import { Minuta, type Rascunho } from './minuta';
import { Assistente } from './assistente';
import type { Auditoria, Contrato, Consulta, Pendencia } from './tipos';
import {
  ArrowRight,
  Eye,
  EyeOff,
  LayoutGrid,
  History,
  Files,
  LogOut,
  Search,
  Inbox,
  MapPin,
  ChevronDown,
  SlidersHorizontal,
  X,
  FileCheck2,
  LockKeyhole,
} from 'lucide-react';
import { Marca, Tema, Curvas } from './identidade';
import { Resumo } from './resumo';
import { Alerta } from './alerta';
import { useEffect, useState, useCallback } from 'react';

const API_URL = '/api';

const mensagens: Record<string, string> = {
  DIVERGENCIA_TOTAL_MOVIMENTO: 'Total SAP divergente',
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
  const [claro, tema] = useState(false);
  return (
    <div className="produto" data-tema={claro ? 'claro' : 'escuro'}>
      <Acesso
        alternarTema={<Tema claro={claro} mudar={() => tema(!claro)} />}
      />
    </div>
  );
}
function Acesso({ alternarTema }: { alternarTema: React.ReactNode }) {
  const [visivel, exibir] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const logout = useCallback(() => setSession(null), []);
  if (session)
    return (
      <CockpitAuditoria
        session={session}
        logout={logout}
        alternarTema={alternarTema}
      />
    );

  return (
    <main className="acesso">
      <div className="capa">
        <Marca />
        <Curvas />
        <div className="frase">
          <p>Auditoria contratual</p>
          <strong>
            Do contrato
            <br />à conferência.
          </strong>
        </div>
      </div>
      <div className="entrada">
        <div className="barra-login">
          <Marca />
          {alternarTema}
        </div>
        <form
          method="post"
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
              if (response.status === 429)
                return setError(
                  'Muitas tentativas. Aguarde um minuto e tente novamente.',
                );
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
          <h1>Acesse sua conta</h1>
          <p>Entre para analisar os contratos da sua regional.</p>
          <label className="block">
            Usuário
            <input
              name="login"
              autoComplete="username"
              required
              className="campo"
            />
          </label>
          <label className="block">
            Senha
            <input
              name="password"
              type={visivel ? 'text' : 'password'}
              autoComplete="current-password"
              required
              className="campo"
            />
          </label>
          <button
            type="button"
            className="olho"
            aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
            onClick={() => exibir(!visivel)}
          >
            {visivel ? <EyeOff /> : <Eye />}
          </button>
          {error && (
            <p role="alert" className="text-rose-300">
              {error}
            </p>
          )}
          <button disabled={busy} className="primario entrar">
            {busy ? 'Entrando…' : 'Entrar'}
            <ArrowRight />
          </button>
        </form>
        <p className="restrito">
          <LockKeyhole />
          Acesso restrito à equipe de auditoria
        </p>
      </div>
    </main>
  );
}

function CockpitAuditoria({
  alternarTema,
  session,
  logout,
}: {
  alternarTema: React.ReactNode;
  session: Session;
  logout: () => void;
}) {
  const [filaAberta, abrirFila] = useState(false);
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
      <header className="topo" id="inicio">
        <div className="limite cabecalho">
          <Marca />
          <nav aria-label="Navegação da auditoria">
            <a href="#inicio">
              <LayoutGrid />
              Visão geral
            </a>
            <a href="#historico">
              <History />
              Vigência
            </a>
            {f && (
              <a href="#analise">
                <Files />
                Análise
              </a>
            )}
          </nav>
          <div className="perfil">
            {alternarTema}
            <span className="avatar">
              {session.login.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <strong>{session.login}</strong>
              <small>{session.papel.toLowerCase()}</small>
            </div>
            <button
              className="icone"
              aria-label="Sair"
              title="Sair"
              onClick={logout}
            >
              <LogOut />
              <span className="sr-only">Sair</span>
            </button>
          </div>
        </div>
      </header>
      <main className="limite grade">
        <div className="titulo">
          <div>
            <p>
              <MapPin />
              {session.regional.toLowerCase()} <span>/</span> Auditoria
              contratual
            </p>
            <h1>
              {c?.cd_contrato ?? 'Contratos'}{' '}
              {c && (
                <small>
                  {c.cd_categoria.toLowerCase().replaceAll('_', ' ')}
                </small>
              )}
            </h1>
          </div>
          <div className="acoes">
            <button
              className="campo abre-fila"
              aria-expanded={filaAberta}
              onClick={() => abrirFila(!filaAberta)}
            >
              <Inbox />
              Fila ({fila.dados?.filter((a) => !a.decisao).length ?? 0})
            </button>
            <label className="seletor">
              <SlidersHorizontal />
              <span>Contrato</span>
              <select
                className="campo mt-2 w-full"
                value={id ?? ''}
                onChange={(e) => escolher({ contrato: e.target.value })}
              >
                {contratos.dados?.map((x) => (
                  <option key={x.cd_contrato}>{x.cd_contrato}</option>
                ))}
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>
        {c && <Resumo contrato={c} fatura={f} />}
        <aside className={'fila painel ' + (filaAberta ? 'aberta' : '')}>
          <div>
            <h2>
              <Inbox />
              Fila regional{' '}
              <span className="selo">
                {fila.dados?.filter((a) => !a.decisao).length ?? '…'} pendentes
              </span>
              <button
                aria-label="Fechar fila"
                className="icone abre-fila"
                onClick={() => abrirFila(false)}
              >
                <X />
              </button>
            </h2>
            <div className="busca">
              <Search />
              <input
                type="search"
                aria-label="Filtrar alertas"
                placeholder="Contrato, MIRO ou alerta"
                className="campo w-full"
                value={filtro}
                onChange={(e) => filtrar(e.target.value)}
              />
            </div>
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
                    onClick={() => {
                      abrirFila(false);
                      escolher({
                        contrato: a.cd_contrato,
                        movimento: a.movimento_id,
                        codigo: a.codigo,
                      });
                    }}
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
        </aside>
        <div className="centro">
          {contratos.erro || consulta.erro ? (
            erro
          ) : !contratos.dados?.length && contratos.dados ? (
            <p>Sem contratos nesta regional.</p>
          ) : !audit || !c ? (
            <p role="status">Carregando auditoria…</p>
          ) : (
            <>
              <LinhaDoTempo
                eventos={audit.timeline_juridica}
                movimentos={movimentos}
                selecionado={f}
                selecionar={(movimento) =>
                  escolher({ contrato: c.cd_contrato, movimento })
                }
              />
              {f?.vigencia === 'VIGENCIA_INDETERMINADA' && (
                <p className="painel">
                  Confira as datas dos eventos jurídicos. Observação de origem:{' '}
                  {audit.contrato.ds_obs_juridica || 'Não informada'}
                </p>
              )}
              {f && (
                <>
                  <div id="analise" className="abas">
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
                  <div className="trabalho">
                    <div className="min-w-0 space-y-4">
                      <Memoria f={f} />
                      {alerta && (
                        <section className="painel">
                          <h2 className="mb-3">
                            <FileCheck2 />
                            Decisão do auditor
                          </h2>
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
