// O BFF transmite um objeto JSON por evento. A rede pode dividir qualquer byte.
export async function lerResposta(
  res: Response,
  parcial: (texto: string) => void,
) {
  if (
    !res.ok ||
    !res.body ||
    !res.headers.get('content-type')?.startsWith('text/event-stream')
  )
    throw new Error('Resposta SSE indisponível');
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '',
    texto = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error('Transmissão interrompida');
      const linhas = (buffer + value).split('\n');
      buffer = linhas.pop() ?? '';
      for (const linha of linhas) {
        if (!linha.startsWith('data:')) continue;
        const parte = JSON.parse(linha.slice(5));
        if (
          parte?.erro !== false ||
          typeof parte.chunk !== 'string' ||
          typeof parte.done !== 'boolean'
        )
          throw new Error('Evento inválido ou falha no provedor');
        texto += parte.chunk;
        if (parte.done) {
          if (!texto.trim()) throw new Error('Resposta vazia');
          return texto;
        }
        parcial(texto);
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
