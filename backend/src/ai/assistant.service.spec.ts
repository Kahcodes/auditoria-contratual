import { Logger } from '@nestjs/common';
import { lastValueFrom, toArray } from 'rxjs';
import { AssistantService, contexto, demonstrar } from './assistant.service.js';
const dados = {
  contrato: {
    cd_contrato: 'CT-1',
    dt_inicio_orig: '01/02/2026',
    dt_fim_orig: '31/08/2026',
    dt_prorrogacao_fim: '30/11/2026',
    saldo_real: '59000.00',
    teto_atualizado: '60000.00',
    total_liquido_sap: '1000.00',
  },
  anexos_juridicos: [
    { id_anexo: 'GED-1', conteudo_extraido_txt: 'Preço em fevereiro' },
  ],
  faturas_auditadas: [
    {
      movimento_id: 'm1',
      nr_doc_miro: 'MIRO-1',
      dt_emissao_nf: '01/02/2026',
      sla: '96.5',
      meta_sla: '98',
      alertas: ['SLA_ABAIXO_META'],
      excecoes: [{ codigo: 'SLA_ABAIXO_META', decisao: { autor: 'privado' } }],
    },
    { movimento_id: 'm2', nr_doc_miro: 'MIRO-2' },
  ],
} as unknown as Parameters<typeof contexto>[0];
const ai = new AssistantService();
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it('responde localmente conforme a pergunta e valida o contexto', () => {
  const c = contexto(dados, 'm1');
  expect(demonstrar(c, 'saldo')).toContain('59000,00');
  expect(demonstrar(c, 'SLA')).toContain('96,5%');
  expect(demonstrar(c, 'GED')).toContain('GED-1');
  expect(() => contexto(dados, 'outro')).toThrow();
  expect(() => contexto(dados, 'm1', 'outro')).toThrow();
  expect(() => ai.responder(dados, 'a'.repeat(601))).toThrow();
});
it('distingue vigência original e prorrogação na pergunta sobre a data do contrato', () => {
  const resposta = demonstrar(contexto(dados), 'qual a data do contrato?');
  expect(resposta).toContain('Início da vigência: 01/02/2026');
  expect(resposta).toContain('Fim original: 31/08/2026');
  expect(resposta).toContain('Prorrogação até 30/11/2026');
});
function real() {
  vi.stubEnv('AI_MODE', 'gemini');
  vi.stubEnv('GEMINI_API_KEY', 'chave-de-teste');
  return lastValueFrom(
    ai.responder(dados, 'Qual o SLA?', 'm1').pipe(toArray()),
  );
}
it('lê SSE fragmentado sem enviar autoria ou movimentos diferentes', async () => {
  const payload = new TextEncoder().encode(
    'data: {"candidates":[{"content":{"parts":[{"text":"Preço"}]}}]}\r\n\r\ndata: {"candidates":[{"content":{"parts":[{"text":" final"}]},"finishReason":"STOP"}]}\n\n',
  );
  const http = vi.fn().mockResolvedValue(
    new Response(
      new ReadableStream({
        start(c) {
          for (const x of payload) c.enqueue(Uint8Array.of(x));
          c.close();
        },
      }),
    ),
  );
  vi.stubGlobal('fetch', http);
  const eventos = await real();
  expect(eventos.map((e) => JSON.parse(e.data).chunk).join('')).toBe(
    'Preço final',
  );
  expect(JSON.parse(eventos.at(-1)!.data).done).toBe(true);
  const [url, init] = http.mock.calls[0];
  expect(url).not.toContain('chave-de-teste');
  expect(init.headers['x-goog-api-key']).toBe('chave-de-teste');
  expect(init.body).toContain('MIRO-1');
  expect(init.body).not.toMatch(/MIRO-2|privado/);
});
it.each([
  new Response('interno', { status: 429 }),
  new Response('data: {}\n'),
  new Response(
    'data: {"candidates":[{"content":{"parts":[{"text":"parcial"}]}}]}\n',
  ),
])('sinaliza falha sem expor detalhes', async (response) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
  const eventos = await real();
  const fim = JSON.parse(eventos.at(-1)!.data);
  expect(fim.erro).toBe(true);
  expect(fim.chunk).not.toMatch(/interno|chave-de-teste/);
});
it('não envia nada ao provedor quando falta chave', async () => {
  const http = vi.fn();
  vi.stubGlobal('fetch', http);
  vi.stubEnv('AI_MODE', 'gemini');
  vi.stubEnv('GEMINI_API_KEY', '');
  const fim = await lastValueFrom(ai.responder(dados, 'Saldo?'));
  expect(JSON.parse(fim.data).erro).toBe(true);
  expect(http).not.toHaveBeenCalled();
});

it('usa apenas o tema no Gemini e insere os dados validados no servidor', async () => {
  const http = vi
    .fn()
    .mockResolvedValue(
      new Response(
        'data: {"candidates":[{"content":{"parts":[{"text":"Solicitamos os registros de desempenho."}]},"finishReason":"STOP"}]}\n\n',
      ),
    );
  vi.stubGlobal('fetch', http);
  vi.stubEnv('AI_MODE', 'gemini');
  vi.stubEnv('GEMINI_API_KEY', 'teste');
  const eventos = await lastValueFrom(
    ai.minuta(dados, 'm1', 'SLA_ABAIXO_META').pipe(toArray()),
  );
  const texto = eventos.map((e) => JSON.parse(e.data).chunk).join('');
  expect(texto).toContain('96,5%');
  expect(texto).toContain('Solicitamos os registros');
  expect(texto).not.toContain('GED-1');
  expect(http.mock.calls[0][1].body).not.toMatch(
    /MIRO-1|privado|GED-1|96.5|CT-1/,
  );
});
it('recusa valores numéricos gerados pelo modelo', async () => {
  vi.stubEnv('AI_MODE', 'gemini');
  vi.stubEnv('GEMINI_API_KEY', 'teste');
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        new Response(
          'data: {"candidates":[{"content":{"parts":[{"text":"Multa de R$ 100"}]},"finishReason":"STOP"}]}\n\n',
        ),
      ),
  );
  const eventos = await lastValueFrom(
    ai.minuta(dados, 'm1', 'SLA_ABAIXO_META').pipe(toArray()),
  );
  expect(JSON.parse(eventos.at(-1)!.data).erro).toBe(true);
  expect(JSON.stringify(eventos)).not.toContain('Multa');
});
it('recusa alertas inexistentes, rejeitados e movimentos externos', () => {
  expect(() => ai.minuta(dados, 'm1', 'OUTRO')).toThrow();
  expect(() => ai.minuta(dados, 'externo', 'SLA_ABAIXO_META')).toThrow();
  const copia = structuredClone(dados);
  copia.faturas_auditadas[0].excecoes[0].decisao!.acao = 'REJEITAR';
  expect(() => ai.minuta(copia, 'm1', 'SLA_ABAIXO_META')).toThrow(
    'Alerta rejeitado',
  );
});

it('interrompe a chamada ao Gemini quando o assinante desconecta', () => {
  vi.stubEnv('AI_MODE', 'gemini');
  vi.stubEnv('GEMINI_API_KEY', 'teste');
  const http = vi.fn(
    (_url: string, init: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init.signal?.addEventListener('abort', () =>
          reject(new Error('cancelado')),
        );
      }),
  );
  vi.stubGlobal('fetch', http);
  const receber = vi.fn();
  const chamada = ai.responder(dados, 'Saldo?').subscribe(receber);
  const signal = http.mock.calls[0][1].signal;
  expect(signal?.aborted).toBe(false);
  chamada.unsubscribe();
  expect(signal?.aborted).toBe(true);
  expect(receber).not.toHaveBeenCalled();
});

it('registra metadados do cancelamento sem incluir pergunta ou texto do GED', () => {
  const log = vi.spyOn(Logger, 'log').mockImplementation(() => {});
  try {
    vi.stubEnv('AI_MODE', 'mock');
    const s = ai
      .responder(dados, 'Pergunta privada', 'm1', undefined, 'u1')
      .subscribe();
    s.unsubscribe();
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        usuario: 'u1',
        contrato: 'CT-1',
        movimento: 'm1',
        documentos: ['GED-1'],
        resultado: 'cancelado',
        operacao: 'pergunta',
      }),
      'AuditoriaIA',
    );
    expect(JSON.stringify(log.mock.calls)).not.toMatch(
      /Pergunta privada|Preço em fevereiro/,
    );
  } finally {
    log.mockRestore();
  }
});
