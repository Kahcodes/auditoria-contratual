export interface ContratoMestreOrigem {
  cd_contrato: string;
  cd_categoria: string;
  cd_regional: string; // Usado no RBAC (multi-tenant)
  dt_inicio_orig: string; // 'DD/MM/YYYY'
  dt_fim_orig: string; // 'DD/MM/YYYY'
  dt_prorrogacao_fim: string | null; // 'DD/MM/YYYY'
  vl_teto_inicial: number;
  vl_aditivo_1: number;
  vl_aditivo_2: number;
  vl_saldo_calculado: number;
  ds_obs_juridica: string;
}

export interface ItemLpuOrigem {
  id_seq: number;
  cd_contrato: string;
  cd_item_servico: string;
  vl_unitario: number;
  dt_inicio_vigencia: string; // 'DD/MM/YYYY'
  dt_fim_vigencia: string | null; // Pode vir NULL
  nr_aditivo_origem: string;
}

export interface MedicaoCampoOrigem {
  id_boletim: string;
  cd_contrato: string;
  cd_item_servico: string;
  dt_execucao_servico: string; // 'DD/MM/YYYY' (competência)
  dt_aprovacao_campo: string; // 'DD/MM/YYYY'
  qtd_medida: number;
  pct_sla_atingido: number; // Meta padrão: 98
}

export interface FaturaSapOrigem {
  nr_doc_miro: string;
  cd_contrato: string;
  id_boletim_ref: string | null; // Pode vir NULL
  tp_movimento: 'FATURA' | 'ESTORNO';
  dt_emissao_nf: string; // 'DD/MM/YYYY'
  qtd_faturada: number;
  vl_unitario_cobrado: number;
  vl_total_movimento: number; // Sempre positivo na origem
}

export interface AnexoGedOrigem {
  id_anexo: string;
  cd_contrato: string;
  tp_documento: 'CONTRATO_ORIGINAL' | 'ADITIVO' | 'TERMO_ENCERRAMENTO';
  nm_arquivo: string;
  dt_upload: string; // 'DD/MM/YYYY'
  conteudo_extraido_txt: string;
}
