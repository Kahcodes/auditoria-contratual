CREATE TYPE "Papel" AS ENUM ('LEITOR', 'AUDITOR');
ALTER TABLE "Usuario" ADD COLUMN "papel" "Papel" NOT NULL DEFAULT 'LEITOR';
-- Preserva a capacidade de decisão das contas de auditoria iniciais.
UPDATE "Usuario" SET "papel" = 'AUDITOR'
WHERE ("login", "cd_regional") IN (('centro','CENTRO-OESTE'), ('norte','NORTE'));
