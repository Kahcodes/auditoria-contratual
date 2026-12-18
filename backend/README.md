# Audita — API de auditoria

O NestJS atua como BFF do cockpit. Siga o [guia de execução](../README.md#execução-local) para preparar PostgreSQL, Prisma e as contas locais. O servidor lê a configuração do arquivo privado na raiz.

- [Rotas de contratos](src/contracts/contracts.controller.ts) expõem auditoria, decisões e respostas via SSE.
- [Motor financeiro](src/domain/audit-engine.ts) calcula valores e alertas.
- [Vigência](src/domain/vigencia.ts) e [linha do tempo](src/domain/timeline.ts) tratam os eventos contratuais.
- [Modelo Prisma](prisma/schema.prisma) define a persistência.

Consulte as [permissões](../README.md#permissões-por-regional) e as [verificações automatizadas](../README.md#verificações-automatizadas).
