import { MessagesSquare } from 'lucide-react';
import { useStreaming } from './use-streaming';
import type { Consulta } from './tipos';

export function Assistente({
  id,
  request,
  modo,
  movimento,
  codigo,
}: {
  id: string;
  request: Consulta;
  modo: 'mock' | 'gemini';
  movimento: string;
  codigo?: string;
}) {
  const { texto, ocupado, erro, iniciar, cancelar } = useStreaming(request);
  function perguntar(q: string) {
    const params = new URLSearchParams({ q: q.trim(), movimento });
    if (codigo) params.set('alerta', codigo);
    return iniciar(
      '/api/contracts/' + encodeURIComponent(id) + '/ask?' + params,
    );
  }
  return (
    <section className="painel">
      <h2>
        <MessagesSquare />
        Assistente do contrato{' '}
        <span className="selo">
          {modo === 'gemini' ? 'Gemini' : 'Simulação'}
        </span>
      </h2>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void perguntar(String(new FormData(e.currentTarget).get('q')));
        }}
      >
        <input
          name="q"
          readOnly={ocupado}
          aria-label="Pergunta sobre o contrato"
          className="campo min-w-0 flex-1"
          placeholder="Pergunte sobre o contrato"
          maxLength={600}
          pattern=".*\S.*"
          required
        />
        <button className="primario" disabled={ocupado}>
          {ocupado ? 'Consultando…' : 'Perguntar'}
        </button>
        {ocupado && (
          <button type="button" className="campo" onClick={cancelar}>
            Cancelar consulta
          </button>
        )}
      </form>
      {erro && (
        <p role="alert" className="mt-2 text-sm text-rose-300">
          {erro}
        </p>
      )}
      <p aria-live="polite" className="sub whitespace-pre-wrap">
        {texto ||
          (ocupado ? 'Aguardando resposta…' : '') ||
          (modo === 'gemini'
            ? 'A pergunta e trechos do contrato serão enviados ao Gemini. Confira a resposta com o GED.'
            : 'Resposta simulada em cerca de cinco segundos.')}
      </p>
    </section>
  );
}
