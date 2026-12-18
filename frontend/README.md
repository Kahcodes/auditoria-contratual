# Audita — Interface de auditoria

O cockpit usa Next.js App Router, TypeScript e Tailwind CSS. Siga o [guia de execução](../README.md#execução-local) para preparar o banco, a API e os usuários antes de iniciar a interface.

O navegador chama `/api/*`. A configuração em [next.config.ts](next.config.ts) encaminha as requisições ao NestJS na porta 3001. A API identifica o usuário pelo JWT e consulta sua regional e seu papel no banco.

- [Tela principal](src/app/page.tsx) reúne a fila, a seleção do contrato e os painéis.
- [Resumo](src/app/resumo.tsx) e [linha do tempo](src/app/linha-do-tempo.tsx) apresentam os resultados da API.
- [Controle de streaming](src/app/use-streaming.ts) permite cancelar o assistente e a minuta separadamente.

[Decisões técnicas](DECISIONS.md) · [Registro de prompts](PROMPTS.md)
