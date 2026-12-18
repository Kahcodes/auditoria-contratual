'use client';

import { useState } from 'react';

export type Excecao = {
  codigo: string;
  mensagem: string;
  decisao: {
    acao: 'APROVAR' | 'REJEITAR';
    motivo: string | null;
    registradoEm: string;
    autor: { login: string };
  } | null;
};

export function Alerta({
  alerta,
  titulo,
  auditor,
  salvar,
}: {
  alerta: Excecao;
  titulo: string;
  auditor: boolean;
  salvar: (acao: 'APROVAR' | 'REJEITAR', motivo?: string) => Promise<void>;
}) {
  const [motivo, setMotivo] = useState('');
  const [rejeitando, setRejeitando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const resposta = alerta.decisao;
  async function decidir(acao: 'APROVAR' | 'REJEITAR') {
    setEnviando(true);
    setErro('');
    try {
      await salvar(acao, acao === 'REJEITAR' ? motivo : undefined);
    } catch {
      setErro(
        'Não foi possível confirmar a decisão. Atualize a página antes de tentar novamente.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
      <p className="text-rose-300">{titulo}</p>
      {resposta ? (
        <p className="text-slate-200">
          <strong>
            {resposta.acao === 'APROVAR' ? 'Aprovado' : 'Rejeitado'}
          </strong>
          {' por '}
          {resposta.autor.login} ·{' '}
          {new Date(resposta.registradoEm).toLocaleString('pt-BR')}
          {resposta.motivo && (
            <span className="block">Motivo: {resposta.motivo}</span>
          )}
        </p>
      ) : !auditor ? (
        <p>Pendente · Somente leitura</p>
      ) : (
        <fieldset
          disabled={enviando}
          className="flex flex-wrap gap-2 disabled:opacity-60"
        >
          {rejeitando ? (
            <>
              <select
                aria-label="Motivo da rejeição"
                className="w-full rounded bg-slate-800 p-2"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              >
                <option value="">Selecione o motivo</option>
                <option>Falso positivo na medição</option>
                <option>Aditivo em tramitação</option>
                <option>Acordo operacional aprovado</option>
              </select>
              <button
                className="rounded bg-rose-700 p-2 disabled:opacity-50"
                disabled={!motivo}
                onClick={() => decidir('REJEITAR')}
              >
                Confirmar rejeição
              </button>
              <button
                onClick={() => {
                  setRejeitando(false);
                  setMotivo('');
                }}
              >
                Cancelar
              </button>
            </>
          ) : (
            <>
              <button
                className="rounded bg-emerald-700 p-2"
                onClick={() => decidir('APROVAR')}
              >
                Aprovar alerta
              </button>
              <button
                className="rounded bg-slate-800 p-2"
                onClick={() => setRejeitando(true)}
              >
                Rejeitar
              </button>
            </>
          )}
        </fieldset>
      )}
      {erro && <p role="alert">{erro}</p>}
    </div>
  );
}
