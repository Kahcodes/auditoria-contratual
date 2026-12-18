import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerResposta } from '../src/app/sse.ts';

function evento(chunk, done = false, erro = false) {
  return 'data: ' + JSON.stringify({ chunk, done, erro }) + '\r\n\r\n';
}
function resposta(texto) {
  const bytes = new TextEncoder().encode(texto);
  const body = new ReadableStream({
    start(c) {
      for (const b of bytes) c.enqueue(Uint8Array.of(b));
      c.close();
    },
  });
  return new Response(body, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
  });
}

test('reúne bytes UTF-8 fragmentados e publica o progresso', async () => {
  const progresso = [];
  const fim = await lerResposta(
    resposta(
      ': comentário\n' + evento('Preço') + evento(' válido') + evento('', true),
    ),
    (p) => progresso.push(p),
  );
  assert.deepEqual(progresso, ['Preço', 'Preço válido']);
  assert.equal(fim, 'Preço válido');
});
for (const [nome, conteudo] of [
  ['sem confirmação', evento('parcial')],
  ['erro do provedor', evento('parcial') + evento('erro', true, true)],
  ['JSON inválido', 'data: {\n\n'],
  ['sem conteúdo', evento('', true)],
  ['formato inválido', evento(20, true)],
])
  test('recusa transmissão ' + nome, async () =>
    assert.rejects(lerResposta(resposta(conteudo), () => {})),
  );
test('recusa falha HTTP antes de ler o corpo', async () =>
  assert.rejects(
    lerResposta(new Response('falha', { status: 503 }), () => {}),
  ));
