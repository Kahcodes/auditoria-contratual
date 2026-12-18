import {
  AnexoGedOrigem,
  ContratoMestreOrigem,
  FaturaSapOrigem,
  ItemLpuOrigem,
  MedicaoCampoOrigem,
} from '../domain/source-tables.types.js';

export const CONTRATOS_MOCK: ContratoMestreOrigem[] = [
  {
    cd_contrato: 'CT-2026-001',
    cd_categoria: 'MANUTENCAO_EQUIP',
    cd_regional: 'CENTRO-OESTE',
    dt_inicio_orig: '01/01/2026',
    dt_fim_orig: '31/12/2026',
    dt_prorrogacao_fim: null,
    vl_teto_inicial: 50000,
    vl_aditivo_1: 10000,
    vl_aditivo_2: 0,
    vl_saldo_calculado: 50000,
    ds_obs_juridica: 'Aditivo 01 em 01/03/2026 reajustou item SRV-01 para R$ 120,00.',
  },
  {
    cd_contrato: 'CT-2026-002',
    cd_categoria: 'FACILITIES_LIMPEZA',
    cd_regional: 'NORTE',
    dt_inicio_orig: '01/02/2026',
    dt_fim_orig: '31/08/2026',
    dt_prorrogacao_fim: '30/11/2026',
    vl_teto_inicial: 80000,
    vl_aditivo_1: 0,
    vl_aditivo_2: 0,
    vl_saldo_calculado: 80000,
    ds_obs_juridica: 'Prorrogação de prazo sem acréscimo de verba até 30/11/2026.',
  },
];

export const LPU_MOCK: ItemLpuOrigem[] = [
  {
    id_seq: 1,
    cd_contrato: 'CT-2026-001',
    cd_item_servico: 'SRV-01',
    vl_unitario: 100,
    dt_inicio_vigencia: '01/01/2026',
    dt_fim_vigencia: '28/02/2026',
    nr_aditivo_origem: 'CONTRATO_ORIGINAL',
  },
  {
    id_seq: 2,
    cd_contrato: 'CT-2026-001',
    cd_item_servico: 'SRV-01',
    vl_unitario: 120,
    dt_inicio_vigencia: '01/03/2026',
    dt_fim_vigencia: null, // Exemplo real de dt_fim_vigencia nula na origem
    nr_aditivo_origem: 'ADITIVO_01',
  },
  {
    id_seq: 3,
    cd_contrato: 'CT-2026-002',
    cd_item_servico: 'LIMP-01',
    vl_unitario: 250,
    dt_inicio_vigencia: '01/02/2026',
    dt_fim_vigencia: null,
    nr_aditivo_origem: 'CONTRATO_ORIGINAL',
  },
];

export const MEDICOES_MOCK: MedicaoCampoOrigem[] = [
  {
    id_boletim: 'BM-101',
    cd_contrato: 'CT-2026-001',
    cd_item_servico: 'SRV-01',
    dt_execucao_servico: '15/02/2026', // Feito em fev (preço R$ 100)
    dt_aprovacao_campo: '20/02/2026',
    qtd_medida: 10,
    pct_sla_atingido: 96.5, // Abaixo da meta de 98%
  },
  {
    id_boletim: 'BM-102',
    cd_contrato: 'CT-2026-002',
    cd_item_servico: 'LIMP-01',
    dt_execucao_servico: '10/04/2026',
    dt_aprovacao_campo: '12/04/2026',
    qtd_medida: 5,
    pct_sla_atingido: 99.0,
  },
];

export const FATURAS_MOCK: FaturaSapOrigem[] = [
  {
    nr_doc_miro: 'MIRO-5001',
    cd_contrato: 'CT-2026-001',
    id_boletim_ref: 'BM-101',
    tp_movimento: 'FATURA',
    dt_emissao_nf: '05/04/2026', // Cobrado em abril com preço de março!
    qtd_faturada: 10,
    vl_unitario_cobrado: 120,
    vl_total_movimento: 1200,
  },
  {
    nr_doc_miro: 'MIRO-5002',
    cd_contrato: 'CT-2026-001',
    id_boletim_ref: null, // Exceção: sem boletim de campo
    tp_movimento: 'ESTORNO',
    dt_emissao_nf: '10/04/2026',
    qtd_faturada: 1,
    vl_unitario_cobrado: 200,
    vl_total_movimento: 200, // Vem positivo na origem
  },
  {
    nr_doc_miro: 'MIRO-6001',
    cd_contrato: 'CT-2026-002',
    id_boletim_ref: 'BM-102',
    tp_movimento: 'FATURA',
    dt_emissao_nf: '15/04/2026',
    qtd_faturada: 5,
    vl_unitario_cobrado: 250,
    vl_total_movimento: 1250,
  },
];

export const ANEXOS_MOCK: AnexoGedOrigem[] = [
  {
    id_anexo: 'GED-01',
    cd_contrato: 'CT-2026-001',
    tp_documento: 'ADITIVO',
    nm_arquivo: 'Aditivo_01_Reajuste_CT001.pdf',
    dt_upload: '02/03/2026',
    conteudo_extraido_txt:
      'Cláusula 2ª: A partir de 01/03/2026, o valor unitário do item SRV-01 passa de R$ 100,00 para R$ 120,00, aplicando-se exclusivamente a serviços executados a partir desta data.',
  },
  {
    id_anexo: 'GED-02',
    cd_contrato: 'CT-2026-002',
    tp_documento: 'ADITIVO',
    nm_arquivo: 'Termo_Prorrogacao_CT002.pdf',
    dt_upload: '25/08/2026',
    conteudo_extraido_txt:
      'Fica prorrogada a vigência contratual até 30/11/2026, sem acréscimo de valor global.',
  },
];