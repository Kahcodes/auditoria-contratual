import { FilePenLine } from 'lucide-react';
import { useStreaming } from './use-streaming';
import type { Consulta } from './tipos';

export type Rascunho = { texto: string; revisado: boolean };
type Props = {
  id: string;
  movimento: string;
  codigo: string;
  modo: 'mock' | 'gemini';
  request: Consulta;
  rascunho?: Rascunho;
  alterar: (value: Rascunho) => void;
};

export function Minuta({
  id,
  movimento,
  codigo,
  modo,
  request,
  rascunho,
  alterar,
}: Props) {
  const {
    texto: parcial,
    ocupado,
    erro,
    iniciar,
    cancelar,
  } = useStreaming(request);
  function gerar() {
    const params = new URLSearchParams({ movimento, alerta: codigo });
    return iniciar(
      '/api/contracts/' + encodeURIComponent(id) + '/draft?' + params,
      (texto) => alterar({ texto, revisado: false }),
    );
  }
  function baixar() {
    if (!rascunho?.revisado) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([rascunho.texto], { type: 'text/plain;charset=utf-8' }),
    );
    link.download = 'minuta-' + id + '-' + movimento + '-' + codigo + '.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <section className="painel space-y-3">
      <h2>
        <FilePenLine />
        Minuta de notificação{' '}
        <span className="selo">{modo === 'mock' ? 'Simulação' : 'Gemini'}</span>
      </h2>
      <p className="sub">
        Confira os valores e a referência sugerida no GED. Edições ficam nesta
        sessão. Nenhum envio automático.
      </p>
      {erro && (
        <p role="alert" className="text-rose-300">
          {erro}
        </p>
      )}
      {ocupado && (
        <>
          <p role="status">Gerando minuta…</p>
          <p className="whitespace-pre-wrap text-sm">{parcial}</p>
          <button className="campo" onClick={cancelar}>
            Cancelar geração
          </button>
        </>
      )}
      {!ocupado && !rascunho && (
        <button className="primario" onClick={gerar}>
          Gerar minuta
        </button>
      )}
      {rascunho && (
        <>
          <textarea
            className="campo w-full leading-6"
            rows={12}
            aria-label="Texto da minuta"
            value={rascunho.texto}
            onChange={(e) =>
              alterar({ texto: e.target.value, revisado: false })
            }
          />
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              disabled={!rascunho.texto.trim()}
              checked={rascunho.revisado}
              onChange={(e) =>
                alterar({ ...rascunho, revisado: e.target.checked })
              }
            />
            Revisei o texto, os valores e as referências
          </label>
          <button
            className="primario"
            disabled={!rascunho.revisado}
            onClick={baixar}
          >
            Baixar minuta (.txt)
          </button>
        </>
      )}
    </section>
  );
}
