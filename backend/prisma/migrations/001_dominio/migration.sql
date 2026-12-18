-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "TipoEvento" AS ENUM ('ADITIVO_FINANCEIRO', 'PRORROGACAO', 'SUSPENSAO', 'ENCERRAMENTO');

-- CreateEnum
CREATE TYPE "TipoMovimento" AS ENUM ('FATURA', 'ESTORNO');

-- CreateEnum
CREATE TYPE "Acao" AS ENUM ('APROVAR', 'REJEITAR');

-- CreateTable
CREATE TABLE "Regional" (
    "codigo" TEXT NOT NULL,

    CONSTRAINT "Regional_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "Contrato" (
    "cd_contrato" TEXT NOT NULL,
    "cd_categoria" TEXT NOT NULL,
    "cd_regional" TEXT NOT NULL,
    "inicio" DATE NOT NULL,
    "fim_original" DATE NOT NULL,
    "teto_inicial" DECIMAL(18,2) NOT NULL,
    "observacao" TEXT NOT NULL,

    CONSTRAINT "Contrato_pkey" PRIMARY KEY ("cd_contrato")
);

-- CreateTable
CREATE TABLE "Evento" (
    "id" TEXT NOT NULL,
    "cd_contrato" TEXT NOT NULL,
    "tipo" "TipoEvento" NOT NULL,
    "inicio" DATE,
    "fim" DATE,
    "valor" DECIMAL(18,2),

    CONSTRAINT "Evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Preco" (
    "id_seq" INTEGER NOT NULL,
    "cd_contrato" TEXT NOT NULL,
    "cd_item_servico" TEXT NOT NULL,
    "vl_unitario" DECIMAL(18,6) NOT NULL,
    "dt_inicio_vigencia" DATE NOT NULL,
    "dt_fim_vigencia" DATE,
    "nr_aditivo_origem" TEXT NOT NULL,

    CONSTRAINT "Preco_pkey" PRIMARY KEY ("id_seq")
);

-- CreateTable
CREATE TABLE "Medicao" (
    "cd_contrato" TEXT NOT NULL,
    "id_boletim" TEXT NOT NULL,
    "cd_item_servico" TEXT NOT NULL,
    "dt_execucao_servico" DATE NOT NULL,
    "dt_aprovacao_campo" DATE NOT NULL,
    "qtd_medida" DECIMAL(18,6) NOT NULL,
    "pct_sla_atingido" DECIMAL(6,3) NOT NULL,

    CONSTRAINT "Medicao_pkey" PRIMARY KEY ("cd_contrato","id_boletim")
);

-- CreateTable
CREATE TABLE "Movimento" (
    "id" TEXT NOT NULL,
    "cd_contrato" TEXT NOT NULL,
    "nr_doc_miro" TEXT NOT NULL,
    "id_boletim_ref" TEXT,
    "tp_movimento" "TipoMovimento" NOT NULL,
    "dt_emissao_nf" DATE NOT NULL,
    "qtd_faturada" DECIMAL(18,6) NOT NULL,
    "vl_unitario_cobrado" DECIMAL(18,6) NOT NULL,
    "vl_total_movimento" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "Movimento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Documento" (
    "id_anexo" TEXT NOT NULL,
    "cd_contrato" TEXT NOT NULL,
    "tp_documento" TEXT NOT NULL,
    "nm_arquivo" TEXT NOT NULL,
    "dt_upload" DATE NOT NULL,
    "conteudo_extraido_txt" TEXT NOT NULL,

    CONSTRAINT "Documento_pkey" PRIMARY KEY ("id_anexo")
);

-- CreateTable
CREATE TABLE "Alerta" (
    "id" TEXT NOT NULL,
    "movimentoId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,

    CONSTRAINT "Alerta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Decisao" (
    "id" TEXT NOT NULL,
    "alertaId" TEXT NOT NULL,
    "autorId" TEXT NOT NULL,
    "acao" "Acao" NOT NULL,
    "motivo" TEXT,
    "registradoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Decisao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Contrato_cd_regional_idx" ON "Contrato"("cd_regional");

-- CreateIndex
CREATE INDEX "Evento_cd_contrato_idx" ON "Evento"("cd_contrato");

-- CreateIndex
CREATE INDEX "Preco_cd_contrato_cd_item_servico_dt_inicio_vigencia_idx" ON "Preco"("cd_contrato", "cd_item_servico", "dt_inicio_vigencia");

-- CreateIndex
CREATE INDEX "Movimento_cd_contrato_nr_doc_miro_idx" ON "Movimento"("cd_contrato", "nr_doc_miro");

-- CreateIndex
CREATE INDEX "Documento_cd_contrato_idx" ON "Documento"("cd_contrato");

-- CreateIndex
CREATE UNIQUE INDEX "Alerta_movimentoId_codigo_key" ON "Alerta"("movimentoId", "codigo");

-- CreateIndex
CREATE INDEX "Decisao_alertaId_registradoEm_idx" ON "Decisao"("alertaId", "registradoEm");

-- AddForeignKey
ALTER TABLE "Contrato" ADD CONSTRAINT "Contrato_cd_regional_fkey" FOREIGN KEY ("cd_regional") REFERENCES "Regional"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evento" ADD CONSTRAINT "Evento_cd_contrato_fkey" FOREIGN KEY ("cd_contrato") REFERENCES "Contrato"("cd_contrato") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Preco" ADD CONSTRAINT "Preco_cd_contrato_fkey" FOREIGN KEY ("cd_contrato") REFERENCES "Contrato"("cd_contrato") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Medicao" ADD CONSTRAINT "Medicao_cd_contrato_fkey" FOREIGN KEY ("cd_contrato") REFERENCES "Contrato"("cd_contrato") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimento" ADD CONSTRAINT "Movimento_cd_contrato_fkey" FOREIGN KEY ("cd_contrato") REFERENCES "Contrato"("cd_contrato") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimento" ADD CONSTRAINT "Movimento_cd_contrato_id_boletim_ref_fkey" FOREIGN KEY ("cd_contrato", "id_boletim_ref") REFERENCES "Medicao"("cd_contrato", "id_boletim") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_cd_contrato_fkey" FOREIGN KEY ("cd_contrato") REFERENCES "Contrato"("cd_contrato") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alerta" ADD CONSTRAINT "Alerta_movimentoId_fkey" FOREIGN KEY ("movimentoId") REFERENCES "Movimento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Decisao" ADD CONSTRAINT "Decisao_alertaId_fkey" FOREIGN KEY ("alertaId") REFERENCES "Alerta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "Decisao" ADD CONSTRAINT motivo_rejeicao CHECK (acao <> 'REJEITAR' OR COALESCE(trim(motivo), '') <> '');
ALTER TABLE "Movimento" ADD CONSTRAINT valor_absoluto CHECK (vl_total_movimento >= 0);
