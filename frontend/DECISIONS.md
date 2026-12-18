# Decisões Arquiteturais — Cockpit de Auditoria Contratual (Trilha B)

## 1. Separação entre Cálculo Determinístico e IA Generativa
O domínio em `backend/src/domain/` calcula valores, SLA e vigência sem depender de IA.
- **Motivo:** Modelos de linguagem podem alucinar valores numéricos. O assistente não altera a auditoria.

O motor usa Prisma.Decimal com precisão local de 48 dígitos significativos para acomodar produtos de dois NUMERIC(18,6). A diferença de preço é multiplicada pela quantidade antes do arredondamento para centavos por movimento. Adotamos ROUND_HALF_UP, com empates afastados de zero, pois o enunciado não especifica a política. A API transmite decimais como texto para preservar a precisão no navegador.

## 2. Tratamento das Inconsistências das Tabelas de Origem
As 5 tabelas de origem (`tb_contratos_mestre`, `tb_itens_lpu_origem`, `tb_medicoes_campo`, `tb_faturas_sap`, `tb_anexos_ged`) são preservadas intactas. Os tratamentos ocorrem na camada de domínio:
- **Datas em `DD/MM/YYYY`:** convertidas para `Date` UTC via `parseBrDate()` antes de qualquer comparação temporal.
- **`dt_fim_vigencia` nula na LPU:** tratada como `Infinity` e ordenada pela `dt_inicio_vigencia` mais recente, garantindo a resolução correta do preço vigente na data de execução do serviço (`dt_execucao_servico`).
- **`ESTORNO` positivo no SAP:** quando `tp_movimento === 'ESTORNO'`, o sinal é invertido (`-1`) no cálculo do total líquido faturado.
- **`id_boletim_ref` nulo em faturas:** gera alerta automático `FATURA_SEM_BOLETIM_CAMPO`.
- **SLA < 98%:** sinalizado automaticamente como `SLA_ABAIXO_META`.

Por contrato e boletim, somamos faturas por emissão e ID. Admitimos parcelas até a quantidade medida. Cada cobrança recebe apenas seu excesso novo, pelo preço cobrado. Nas unidades cobertas, usamos a diferença assinada entre preço cobrado e vigente. Arredondamos a soma no fim do movimento. Estornos afetam o saldo financeiro, mas não recompõem quantidades sem vínculo comprovado.

Com boletim e sem LPU vigente, a fatura recebe um alerta e a diferença total fica pendente. O excesso quantitativo continua visível. Usamos o ID interno do movimento para separar decisões de um mesmo MIRO.

A vigência usa a data de execução. O prazo inclui a maior prorrogação. A suspensão inclui os extremos e pode ficar aberta. O início do encerramento (ou fim, se apenas ele existir) é o primeiro dia impedido. Uma emissão posterior pode ser residual quando a execução foi válida antes do corte. Eventos incompletos exigem revisão. Aplicamos apenas eventos estruturados.

A linha do tempo identifica a versão pelo ID da LPU que o motor selecionou na execução. A vigência jurídica é avaliada separadamente. Um preço de referência pode existir durante uma suspensão. Eventos sem data inicial aparecem no fim, sem inferir início pelo upload.

O cockpit exibe os produtos calculados pelo backend antes do arredondamento final. A busca textual sugere documentos do próprio contrato por código de item ou tema do alerta. A confirmação da pertinência cabe ao auditor.

## 3. Isolamento Multi-Tenant e RBAC no Backend
O JWT identifica o usuário. A API consulta o papel e a regional no PostgreSQL em cada requisição protegida. O RegionalRbacGuard exige permissão explícita na rota e verifica a regional do contrato. A listagem filtra os contratos pela regional autenticada. LEITOR e AUDITOR consultam dados e o assistente. Somente AUDITOR registra decisões. Novos usuários recebem LEITOR por padrão.

## 4. Streaming (SSE) e Proxy Reverso no Next.js
- O endpoint `GET /contracts/:id/ask` utiliza `@Sse` (Server-Sent Events) do NestJS para transmitir respostas do Gemini ou simular cinco segundos de latência no modo local sem bloquear o carregamento imediato da memória de cálculo financeira.
- No Next.js App Router, `rewrites` em `next.config.ts` direcionam `/api/*` para o backend NestJS (`127.0.0.1:3001`), evitando erros de CORS em ambientes de desenvolvimento e atuando como camada BFF.

Cada painel usa sua própria instância de useStreaming e AbortController. A leitura incremental preserva caracteres UTF-8 divididos entre pacotes. Somente a confirmação final permite editar a minuta. As consultas financeiras têm ciclo de carregamento independente.

## 5. Limitações Conhecidas e Próximos Passos
- As consultas de contratos, eventos, preços, medições, movimentos e documentos usam Prisma com filtro regional. Os dados simulados alimentam apenas a carga inicial. Recalculamos os alertas na consulta. Na primeira decisão, o Prisma grava alerta e decisão juntos. A chave única de movimento e código impede duplicidade. Não há reabertura ou versionamento de decisões nesta versão.
- O provedor Gemini é opcional. Só o backend lê a chave. Limitamos o contexto ao contrato autorizado e ao movimento selecionado, com até cinco trechos do GED. Respostas são consultivas. Falhas não alteram cálculos nem acionam simulação silenciosa.
## Minuta e revisão

Somente o auditor gera minutas para alertas não rejeitados. Valores e referências vêm do servidor. O Gemini recebe o tema e redige o pedido de esclarecimentos. A conferência para download é local e independente da decisão persistida. A aplicação não envia notificações.
