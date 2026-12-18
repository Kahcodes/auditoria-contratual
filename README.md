# Audita — Auditoria contratual corporativa

**Trilha B · Full Stack Pleno**

O auditor compara uma cobrança do SAP com a medição e o preço vigente na execução do serviço. O cockpit reúne o cálculo, a evidência documental e a decisão humana. A demonstração funciona sem chave do Gemini.

[Decisões técnicas](frontend/DECISIONS.md) · [Uso de IA no desenvolvimento](frontend/PROMPTS.md) · [Capturas do cockpit](#cockpit)

## Execução local

Use Node.js 24, npm e Docker com Compose v2 em Linux, macOS, WSL ou Codespaces. Reserve as portas 3000, 3001 e 5432. Com o Docker ativo, execute na raiz do repositório.

```bash
npm run setup
npm run dev
```

O primeiro comando prepara o arquivo privado `.env`, inicia o PostgreSQL, instala as dependências, aplica as migrações, carrega os dados e cria três usuários locais. A demonstração começa em modo simulado numa instalação nova. O segundo comando mantém a API e a interface no mesmo terminal.

**Primeiro acesso.** Aguarde os dois servidores iniciarem. Abra http://localhost:3000 ou a porta 3000 na aba **Portas** do Codespaces. Entre como `centro`. No arquivo `.env` da raiz, copie só o valor à direita de `DEMO_CENTRO_PASSWORD=` e cole no campo **Senha**. Cada instalação gera as próprias senhas. Não compartilhe o arquivo.

Para encerrar os servidores, use Ctrl+C. Nas próximas sessões, basta `npm run dev`. O banco pode ser parado com `docker compose stop postgres`. Se precisar reinstalar as dependências, pare os servidores antes de repetir o setup. Preserve o arquivo `.env` junto com o volume local. A carga mantém usuários existentes e não troca suas senhas.

### Roteiro de avaliação

1. Entre como `centro` e selecione a MIRO-5001. Confira a diferença de R$ 200,00 e gere uma minuta. Para preservar a demonstração, abra a rejeição e cancele antes de confirmar. Decisões confirmadas são definitivas.
2. Saia e entre como `leitor` com a senha de `DEMO_LEITOR_PASSWORD`. A mesma regional continua visível. O leitor pode consultar o assistente, mas não pode decidir ou gerar minutas.
3. Saia e entre como `norte` com a senha de `DEMO_NORTE_PASSWORD`. O auditor vê a MIRO-6001. A fila vazia é esperada nos dados iniciais do Norte. O contrato da MIRO-5001 pertence ao Centro-Oeste e fica fora do seu acesso.

## Instalação manual alternativa

Se já executou o setup, pule os comandos manuais. Para fazer a instalação por etapas, use Bash e OpenSSL.

### PostgreSQL local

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

### Modelo e dados de demonstração

Com o PostgreSQL local ativo e o arquivo `.env` na raiz, execute:

```bash
cd backend
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:check
cd ..
```

A carga transforma os cinco conjuntos de origem em uma transação. Repetir a carga ignora chaves existentes sem atualizar registros. Os IDs dos movimentos seguem a ordem fixa dos exemplos. O verificador espera os dados originais e calcula os saldos de R$ 59.000,00 e R$ 78.750,00 diretamente dos registros persistidos.

### Cenários jurídicos opcionais

Depois da carga inicial, execute `npm run db:cenarios` dentro de `backend` para adicionar o contrato de demonstração `DEMO-JURIDICO` ao Centro-Oeste. Repetir o comando preserva o contrato já criado. Recarregue o cockpit e entre como `centro`. Os eventos foram transcritos do texto fictício GED-DEMO.

| Movimento | O que conferir em janeiro de 2026 |
| --- | --- |
| DEMO-6 | Execução durante a suspensão de 5 a 8 de janeiro |
| DEMO-24 | Execução antes do corte com emissão residual em 27 de janeiro |
| DEMO-25 | Execução no dia do corte e lançamento SAP R$ 20,00 acima do produto faturado |
| DEMO-26 | Ausência de boletim, sem competência comprovada |

### Autenticação local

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

Em outro terminal, a partir da raiz, inicie a interface.

```bash
cd frontend
npm ci
npm run dev
```

Abra http://localhost:3000. Use o login `centro`, `norte` ou `leitor` com a senha da variável correspondente no arquivo local. A carga preserva contas existentes. Alterar a senha no arquivo depois da criação não atualiza o hash no banco.

O login em `POST /auth/login` recebe `login` e `password`. O navegador mantém o JWT em memória e usa o cabeçalho Authorization Bearer. O token expira em 30 minutos. Sair ou recarregar a página encerra a sessão local, sem revogar tokens já emitidos.

No Codespaces, mantenha as portas privadas e abra a porta 3000 na aba **Portas**. Para verificar se a API está ativa pelo mesmo endereço, acesse `/api/health`. Essa verificação indica que o processo está respondendo. Use `npm run db:check` no backend para conferir o banco.

A API limita o login a 20 requisições por minuto por IP. O proxy local pode compartilhar esse IP entre navegadores. Perguntas e minutas têm limites separados de 10 requisições por minuto por usuário. Os contadores ficam na memória do processo. O navegador usa o proxy do Next.js na mesma origem.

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

O campo `diferenca_total` fica nulo em estornos ou sem preço aplicável. O campo `valor_liquido_sap` já contém o sinal financeiro. A análise temporal considera eventos estruturados no PostgreSQL. A carga inicial tem uma prorrogação. Quando a observação menciona suspensão, encerramento ou rescisão sem evento correspondente, o motor solicita revisão. A busca por palavras pode gerar falsos positivos ou perder outras formulações. Só as datas estruturadas definem o corte.

O campo `meta_sla` vem da regra da categoria. O padrão é 98%. A diferença `diferenca_sap` compara o lançamento com o produto de quantidade e preço cobrado arredondado a centavos. Se divergirem, o alerta `DIVERGENCIA_TOTAL_MOVIMENTO` permite decidir separadamente. O saldo continua baseado no SAP e `diferenca_total` compara o produto faturado com o previsto.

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

Escolha um movimento no seletor da linha do tempo, ou na fila regional. Na MIRO-5001, a execução em 15/02/2026 destaca o preço de R$ 100,00. O reajuste para R$ 120,00 só começa em março, embora a nota tenha sido emitida em abril.

A rota `GET /contracts/:id/audit` fornece `timeline_juridica` com datas ISO e `preco_vigente_id` por movimento. A lista mantém eventos de início desconhecido no fim. O campo `timeline_lpu` continua disponível.

## Cockpit

![Cockpit com alerta de preço selecionado](docs/cockpit.png)

[Versão para celular](docs/cockpit-mobile.png) · [Tema claro](docs/cockpit-claro.png) · [Tela de acesso](docs/login.png)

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

O log de aplicação `AuditoriaIA` registra identificadores do usuário, contrato, movimento e documentos de contexto, operação, modo, modelo, horário e resultado. A mensagem de auditoria omite perguntas, respostas e conteúdo do GED. A retenção depende do ambiente de execução. A revisão do download continua local.

## Minuta de notificação

Com o perfil de auditor, selecione um alerta pendente ou aprovado e clique em **Gerar minuta** ao lado da memória de cálculo. Confira o texto com o movimento e o GED, edite e marque a confirmação de revisão para baixar o arquivo TXT. Qualquer edição desmarca a confirmação. O rascunho pertence à combinação de contrato, movimento e alerta. Ele permanece em memória ao alternar registros, até recarregar a página ou sair. O download não registra uma decisão nem envia uma mensagem.

A rota SSE `GET /contracts/:id/draft?movimento=...&alerta=...` verifica a regional, o papel e a situação do alerta. O servidor monta os fatos financeiros e a referência documental sugerida por correspondência textual. No modo Gemini, envia apenas o tema e as instruções de redação para solicitar o parágrafo de esclarecimentos. No modo local, usa um texto padrão em cinco partes. A minuta não aplica glosas ou multas.

## Verificações automatizadas

Após a preparação do banco e dos usuários, execute na raiz. Use o banco local de demonstração para os testes de integração.

```bash
(cd backend && npm run lint && npm test && npm run test:e2e && npm run build)
(cd frontend && npm run lint && npm test && npm run build)
```

## Validação do streaming

Use Node.js 24 e execute `npm test` em `frontend` para verificar o leitor SSE, incluindo caracteres fragmentados e falhas de transmissão. Em `backend`, execute `npm test` e `npm run test:e2e`. A suíte HTTP requer PostgreSQL e os dados de demonstração.

Para reproduzir a demonstração com `AI_MODE=mock`, entre como auditor do Centro-Oeste, selecione a divergência de preço da MIRO-5001 e pergunte pelo saldo. Inicie também a minuta. Durante os cinco segundos, filtre a fila e confira a memória de cálculo. Cancele uma das operações e acompanhe a outra. Trocar o alerta encerra as transmissões em andamento. O formulário da nova consulta começa vazio.

O cockpit espera até 15 segundos pelas leituras da fila e da auditoria e até 30 segundos pela transmissão completa. O provedor possui um limite de 25 segundos no backend. Uma resposta sem confirmação de conclusão é descartada.
