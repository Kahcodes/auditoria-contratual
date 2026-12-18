# Audita — Decisões técnicas da Trilha B

## Onde ficam as regras e permissões

O NestJS atua como BFF. O Next.js encaminha `/api/*` ao servidor e apresenta os resultados. O JWT identifica o usuário. A cada requisição protegida, a API consulta papel e regional no PostgreSQL. Assim, a mudança de permissão vale na próxima consulta. O RegionalRbacGuard exige autorização explícita e verifica a regional do contrato. A fila também é filtrada na origem.

LEITOR e AUDITOR consultam contratos e fazem perguntas. Apenas AUDITOR gera minutas e registra decisões. O servidor recalcula os alertas na consulta. Ao decidir, grava alerta e decisão na mesma transação. A chave única por movimento e código evita decisões duplicadas. O ID interno distingue movimentos com o mesmo MIRO. Não há reabertura nesta versão.

## Qual preço aplicar

A data de execução do serviço determina o preço. A emissão da fatura pode ocorrer depois de um reajuste. Na MIRO-5001, por exemplo, as dez unidades executadas em fevereiro custavam R$ 100,00 cada. A cobrança de R$ 120,00 por unidade em abril gera uma diferença de R$ 200,00.

Datas de origem são interpretadas em UTC. Entre preços elegíveis, prevalece o início mais recente. O fim ausente deixa o intervalo aberto. A linha do tempo destaca o ID escolhido pelo motor. Eventos sem início aparecem no fim, pois a data de upload não comprova vigência.

A validade jurídica é avaliada separadamente do preço. Consideramos a maior prorrogação, suspensões inclusivas e o início do encerramento como primeiro dia impedido. Na ausência desse início, usamos a data final do encerramento. Uma execução válida antes do corte pode justificar uma cobrança residual. Apenas eventos estruturados entram no cálculo.

## Como calcular e explicar divergências

A regra da categoria fornece a meta de SLA ao motor, ao cockpit e à minuta. As duas categorias usam o padrão de 98%. Uma nova meta pode ser cadastrada em `categoria.ts` sem modificar o cálculo de saldo.

Confrontamos o lançamento SAP com quantidade vezes preço cobrado, arredondado a centavos. Uma divergência gera alerta separado para evitar dupla contagem com a diferença contratual. O saldo preserva o lançamento original.

O domínio usa aritmética decimal com 48 dígitos significativos e transmite valores como texto. Como o enunciado não define arredondamento, adotamos ROUND_HALF_UP ao final de cada movimento, com empates afastados de zero.

Por contrato e boletim, acumulamos parcelas em ordem de emissão e ID. Nas unidades cobertas pela medição, aplicamos a diferença entre preço cobrado e vigente. Cada parcela responde apenas pelo novo excesso de quantidade, ao preço cobrado. Sem preço vigente, a diferença total fica pendente e o excesso continua visível. Estornos positivos reduzem o faturamento líquido. Sem vínculo comprovado, não recompõem quantidades.

## Onde entra a IA

O cálculo independe do Gemini. A busca textual sugere evidências do contrato por item ou tema. O auditor confere a cláusula original. Para perguntas, o servidor limita o contexto ao contrato autorizado, ao movimento e a trechos de até cinco documentos. Na minuta, o servidor monta os valores e referências. O modelo redige o pedido de esclarecimentos.

O assistente e a minuta usam transmissões SSE independentes, cada uma com cancelamento próprio. O modo local simula cinco segundos de espera. A memória de cálculo permanece disponível. Falhas do provedor são exibidas sem troca automática para simulação.

O auditor só pode editar uma minuta completa. Cada edição exige nova confirmação antes do download. Essa revisão fica no navegador e não registra uma decisão. Não há envio automático de notificações.
