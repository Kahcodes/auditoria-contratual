# Cockpit de Auditoria Contratual — Trilha B (Full Stack Pleno)

Plataforma web para auditoria de contratos corporativos que combina **cálculos financeiros determinísticos em TypeScript** com **análise jurídica e assistente de IA em Streaming (SSE)**.

## Stack
- **Backend (BFF):** NestJS + TypeScript (`backend/`)
- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS (`frontend/`)
- **Segurança:** RBAC / Multi-tenancy por Regional via `RegionalRbacGuard` (`x-regional`)
- **IA:** Endpoint `/contracts/:id/ask` com Server-Sent Events (SSE)

## Como executar

### 1. Backend (porta 3001)
```bash
cd backend
npm install
npm run start:dev