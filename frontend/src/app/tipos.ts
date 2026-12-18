import type { Excecao } from './alerta';
import type { Evento, Movimento } from './linha-do-tempo';

export type Contrato = {
  cd_contrato: string;
  ds_obs_juridica: string;
  cd_categoria: string;
  saldo_real: string;
  teto_atualizado: string;
  total_liquido_sap: string;
};
export type Fatura = Movimento & {
  id_boletim_ref: string | null;
  qtd_medida: string | null;
  qtd_faturada: string;
  qtd_acumulada: string | null;
  qtd_coberta: string | null;
  qtd_excedente: string | null;
  valor_excedente: string;
  meta_sla: string;
  sla: string | null;
  vl_unitario_cobrado: string;
  vl_unitario_vigente: string | null;
  total_esperado: string | null;
  total_calculado: string | null;
  diferenca_sap: string | null;
  diferenca_total: string | null;
  valor_liquido_sap: string;
  excecoes: (Excecao & { documentos: string[] })[];
};
export type Documento = {
  id_anexo: string;
  nm_arquivo: string;
  dt_upload: string;
  conteudo_extraido_txt: string;
};
export type Auditoria = {
  ai_mode: 'mock' | 'gemini';
  contrato: Contrato;
  faturas_auditadas: Fatura[];
  timeline_juridica: Evento[];
  anexos_juridicos: Documento[];
};
export type Pendencia = Excecao &
  Pick<Movimento, 'movimento_id' | 'nr_doc_miro'> & { cd_contrato: string };
export type Consulta = (url: string, init?: RequestInit) => Promise<Response>;
