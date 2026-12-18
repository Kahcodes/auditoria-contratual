# auditoria-contratual
## PostgreSQL local

Na raiz do repositório, com Docker Compose e OpenSSL disponíveis, execute em Bash:

```bash
# Gera uma senha local apenas na primeira configuração
if [ ! -e .env ]; then
  (umask 077; senha=$(openssl rand -hex 24) && printf 'POSTGRES_PASSWORD=%s\n' "$senha" > .env)
fi
docker compose up -d --wait postgres
docker compose exec -T postgres psql -U auditoria -d auditoria -c 'SELECT current_database();'
```

O banco fica em `127.0.0.1:5432`. Para mudar a porta, defina `POSTGRES_PORT` no `.env` conforme o modelo `.env.example`. A senha é aplicada na inicialização do volume. Guarde o arquivo local fora do Git.

Use `docker compose stop postgres` para parar o serviço preservando os dados. A API consulta os dados da auditoria no PostgreSQL. As decisões humanas ficam no PostgreSQL.

## Modelo e dados de demonstração

Com o PostgreSQL local ativo e o arquivo `.env` na raiz, execute:

```bash
cd backend
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:check
```

A carga transforma os cinco conjuntos de origem em uma transação. Repetir a carga ignora chaves existentes sem atualizar registros. Os IDs dos movimentos seguem a ordem fixa dos exemplos. O verificador espera os dados originais e calcula os saldos de R$ 59.000,00 e R$ 78.750,00 diretamente dos registros persistidos.

## Autenticação local

Na raiz, após a configuração do banco, gere os segredos ausentes no arquivo local. Se usou o modelo, preencha também eventuais campos vazios antes de continuar.

```bash
chmod 600 .env
for key in JWT_SECRET DEMO_CENTRO_PASSWORD DEMO_NORTE_PASSWORD DEMO_LEITOR_PASSWORD; do
  grep -q "^$key=" .env || printf '\n%s=%s\n' "$key" "$(openssl rand -hex 32)" >> .env
done
cd backend
npm run db:users
npm run test:e2e
npm run start:dev
```

Em outro terminal, dentro de `frontend`, execute `npm ci` e `npm run dev`. Abra http://localhost:3000. Use o login `centro`, `norte` ou `leitor` com a senha da variável correspondente no arquivo local. A carga preserva contas existentes. Alterar a senha no arquivo depois da criação não atualiza o hash no banco.

O login em `POST /auth/login` recebe `login` e `password`. O navegador mantém o JWT em memória e usa o cabeçalho Authorization Bearer. O token expira em 30 minutos. Sair ou recarregar a página encerra a sessão local, sem revogar tokens já emitidos.

## Permissões por regional

| Login | Papel | Regional | Senha no .env |
| --- | --- | --- | --- |
| centro | AUDITOR | Centro-Oeste | DEMO_CENTRO_PASSWORD |
| norte | AUDITOR | Norte | DEMO_NORTE_PASSWORD |
| leitor | LEITOR | Centro-Oeste | DEMO_LEITOR_PASSWORD |

Ambos os papéis podem listar contratos, consultar auditorias e perguntar ao assistente da própria regional. Somente auditores podem registrar decisões. Para atualizar uma instalação existente, gere a variável do leitor pelo procedimento acima e execute `npm run db:generate`, `npm run db:migrate` e `npm run db:users` em `backend`. Reinicie a API e entre novamente no cockpit.

## Valores decimais da API

Em `GET /contracts` e `GET /contracts/:id/audit`, valores monetários e quantidades faturadas são strings decimais com ponto, sem separador de milhar. Totais e saldos usam duas casas, como `"59000.00"`. Preços preservam até seis casas e o preço vigente ausente continua `null`. Atualize a API e o cockpit juntos. Execute `npm test` em `backend` para testar o motor sem banco.

## Auditoria por movimento

O campo `diferenca_total` fica nulo em estornos ou sem preço aplicável. O campo `valor_liquido_sap` já contém o sinal financeiro. A análise temporal considera eventos estruturados no PostgreSQL. A carga inicial tem uma prorrogação. Suspensões e encerramentos são exercitados nos testes.

## Fila regional e decisões

`GET /contracts/exceptions` retorna os alertas atuais da regional. Cada linha traz contrato, movimento, MIRO, código, mensagem e decisão. O valor `decisao: null` indica pendência. A mesma informação aparece em `faturas_auditadas[].excecoes` na auditoria individual.

Em `POST /contracts/:id/decisions`, envie o identificador do movimento e o código retornados pela API. Exemplo de rejeição para um alerta de preço:

```json
{
  "movimento_id": "demo-1",
  "codigo": "DIVERGENCIA_PRECO_LPU",
  "acao": "REJEITAR",
  "motivo": "Aditivo em tramitação"
}
```

Para aprovar, envie `APROVAR` sem motivo. A rejeição aceita “Falso positivo na medição”, “Aditivo em tramitação” ou “Acordo operacional aprovado”. Apenas auditores podem decidir. O servidor registra o autor e a data. A primeira decisão é definitiva nesta versão. Repetições retornam HTTP 409. A decisão não altera o saldo SAP.

## Linha do tempo jurídica

Escolha um movimento no seletor da linha do tempo, na fila regional ou no cartão da memória de cálculo. Na MIRO-5001, a execução em 15/02/2026 destaca o preço de R$ 100,00. O reajuste para R$ 120,00 só começa em março, embora a nota tenha sido emitida em abril.

A rota `GET /contracts/:id/audit` fornece `timeline_juridica` com datas ISO e `preco_vigente_id` por movimento. A lista mantém eventos de início desconhecido no fim. O campo `timeline_lpu` continua disponível.

## Cockpit

![Cockpit com alerta de preço selecionado](docs/cockpit.png)

Filtre a fila por contrato, MIRO ou alerta. A seleção sincroniza o movimento, a linha do tempo, o cálculo, o texto do GED e a decisão. A diferença usa o total calculado pela quantidade e pelo preço unitário. O movimento SAP exibe o lançamento recebido, que pode divergir desse produto.

Na MIRO-5001, alterne entre preço e SLA. O documento GED-01 menciona o item SRV-01. A correspondência textual é uma sugestão para revisão. Quando o texto não menciona o tema, os demais documentos ficam disponíveis para consulta manual.

## Assistente do contrato

Sem configuração, o NestJS executa a demonstração local. Pergunte “Qual é o saldo?”, “Explique a divergência” ou “Qual é o prazo?”. A resposta usa palavras-chave e chega em cinco partes em aproximadamente cinco segundos.

Para usar o provedor real, configure no arquivo privado `.env` da raiz e reinicie o NestJS:

```dotenv
AI_MODE=gemini
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_API_KEY=
```

Preencha a chave apenas no ambiente local do servidor. Verifique no cockpit se aparece Gemini. Retorne a `AI_MODE=mock` para desativar chamadas externas. O modo real usa a [API de streaming do Gemini](https://ai.google.dev/api/generate-content), pode gerar custos e requer acesso ao modelo configurado. Use somente dados autorizados para envio ao provedor.

A rota SSE `GET /contracts/:id/ask` aceita `q` (até 600 caracteres), `movimento` e `alerta`. Sem movimento, usa o primeiro do contrato. Evite dados sensíveis na pergunta, pois a URL pode aparecer em logs. O backend envia a pergunta, um resumo do contrato, dados do movimento selecionado e até 2.000 caracteres de cada um dos cinco anexos mais recentes. Uma resposta pode ser incompleta ou incorreta. Confira valores e citações antes de decidir. O assistente não altera o banco.

A transmissão termina com `done: true`. Se houver erro ou expirar o limite de 25 segundos do provedor, a interface descarta o texto parcial e informa a indisponibilidade. Os testes usam respostas controladas, sem chamadas reais ao Gemini.

## Minuta de notificação

Com o perfil de auditor, selecione um alerta pendente ou aprovado e clique em **Gerar minuta** ao lado da memória de cálculo. Confira o texto com o movimento e o GED, edite e marque a confirmação de revisão para baixar o arquivo TXT. Qualquer edição desmarca a confirmação. O rascunho pertence à combinação de contrato, movimento e alerta. Ele permanece em memória ao alternar registros, até recarregar a página ou sair. O download não registra uma decisão nem envia uma mensagem.

A rota SSE `GET /contracts/:id/draft?movimento=...&alerta=...` verifica a regional, o papel e a situação do alerta. O servidor monta os fatos financeiros e a referência documental sugerida por correspondência textual. No modo Gemini, envia apenas o tema e as instruções de redação para solicitar o parágrafo de esclarecimentos. No modo local, usa um texto padrão em cinco partes. A minuta não aplica glosas ou multas.

## Validação do streaming

Use Node.js 24 e execute `npm test` em `frontend` para verificar o leitor SSE, incluindo caracteres fragmentados e falhas de transmissão. Em `backend`, execute `npm test` e `npm run test:e2e`. A suíte HTTP requer PostgreSQL e os dados de demonstração.

Para reproduzir a demonstração com `AI_MODE=mock`, entre como auditor do Centro-Oeste, selecione a divergência de preço da MIRO-5001 e pergunte pelo saldo. Inicie também a minuta. Durante os cinco segundos, filtre a fila e confira a memória de cálculo. Cancele uma das operações e acompanhe a outra. Trocar o alerta encerra as transmissões em andamento. O formulário da nova consulta começa vazio.

O cockpit espera até 15 segundos pelas leituras da fila e da auditoria e até 30 segundos pela transmissão completa. O provedor possui um limite de 25 segundos no backend. Uma resposta sem confirmação de conclusão é descartada.
