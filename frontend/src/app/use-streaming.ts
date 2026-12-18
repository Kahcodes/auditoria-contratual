import { useEffect, useRef, useState } from 'react';
import type { Consulta } from './tipos';
import { lerResposta } from './sse';

const inicial = { texto: '', ocupado: false, erro: '' };

export function useStreaming(request: Consulta) {
  const [estado, definir] = useState(inicial);
  const atual = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      atual.current?.abort();
      atual.current = null;
    },
    [],
  );

  function cancelar() {
    atual.current?.abort();
    atual.current = null;
    definir(inicial);
  }

  async function iniciar(url: string, concluir?: (texto: string) => void) {
    if (atual.current) return;
    const controle = new AbortController();
    atual.current = controle;
    const limite = setTimeout(() => controle.abort(), 30000);
    definir({ ...inicial, ocupado: true });
    try {
      const res = await request(url, {
        signal: controle.signal,
        cache: 'no-store',
      });
      if (res.status === 429 && atual.current === controle) {
        definir({
          ...inicial,
          erro: 'Limite de consultas atingido. Tente novamente em um minuto.',
        });
        return;
      }
      const texto = await lerResposta(res, (texto) => {
        if (atual.current === controle && !controle.signal.aborted)
          definir({ texto, ocupado: true, erro: '' });
      });
      if (atual.current !== controle) return;
      controle.signal.throwIfAborted();
      definir({ ...inicial, texto });
      concluir?.(texto);
    } catch {
      if (atual.current !== controle) return;
      const erro = controle.signal.aborted
        ? 'Tempo de espera esgotado. Tente novamente.'
        : 'Transmissão indisponível ou incompleta. Tente novamente.';
      definir({ ...inicial, erro });
    } finally {
      clearTimeout(limite);
      if (atual.current === controle) atual.current = null;
    }
  }
  return { ...estado, iniciar, cancelar };
}
