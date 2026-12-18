import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { relacionado } from '../domain/evidencia.js';
import type { ContractsService } from '../contracts/contracts.service.js';

type Audit = Awaited<ReturnType<ContractsService['auditar']>>;
const temas: Record<string, string> = {
  DIVERGENCIA_TOTAL_MOVIMENTO: 'divergência no total do lançamento SAP',
  DIVERGENCIA_PRECO_LPU: 'divergência de preço unitário',
  QUANTIDADE_ACIMA_MEDICAO: 'quantidade faturada acima da medição',
  SLA_ABAIXO_META: 'nível de serviço abaixo da meta',
  FATURA_SEM_BOLETIM_CAMPO: 'boletim de campo pendente',
  LPU_NAO_ENCONTRADA: 'preço de referência pendente',
  ANTES_DO_INICIO: 'execução anterior ao início do contrato',
  APOS_CORTE: 'execução a partir do corte de encerramento',
  SUSPENSO: 'execução durante suspensão contratual',
  PRAZO_EXPIRADO: 'execução após o prazo contratual',
  VIGENCIA_INDETERMINADA: 'vigência contratual a esclarecer',
};
const numero = (v: string | null) => v?.replace('.', ',') ?? 'indisponível';

export function prepararMinuta(a: Audit, movimento: string, codigo: string) {
  if (
    typeof movimento !== 'string' ||
    !movimento ||
    typeof codigo !== 'string' ||
    !codigo
  )
    throw new BadRequestException('Selecione o movimento e o alerta.');
  const f = a.faturas_auditadas.find((x) => x.movimento_id === movimento);
  if (!f) throw new NotFoundException('Movimento não encontrado.');
  const alerta = f.excecoes.find((x) => x.codigo === codigo);
  if (!alerta || !temas[codigo])
    throw new BadRequestException('Alerta inválido.');
  if (alerta.decisao?.acao === 'REJEITAR')
    throw new ConflictException('Alerta rejeitado.');
  const tema = temas[codigo];
  const fatos = [
    'Assunto: Solicitação de esclarecimentos sobre ' +
      tema +
      ' — contrato ' +
      a.contrato.cd_contrato,
    'Prezados,',
    'Durante a conferência do documento ' +
      f.nr_doc_miro +
      ', emitido em ' +
      f.dt_emissao_nf +
      ', identificamos a seguinte pendência: ' +
      tema +
      '.',
  ];
  if (f.dt_execucao_servico)
    fatos.push(
      'Serviço ' +
        f.cd_item_servico +
        ' executado em ' +
        f.dt_execucao_servico +
        ' conforme boletim ' +
        f.id_boletim_ref +
        '.',
    );
  if (codigo === 'DIVERGENCIA_TOTAL_MOVIMENTO')
    fatos.push(
      'O SAP registra R$ ' +
        numero(f.valor_liquido_sap) +
        '. O produto da quantidade pelo preço cobrado é R$ ' +
        numero(f.total_calculado) +
        '. A diferença após arredondamento é R$ ' +
        numero(f.diferenca_sap) +
        '.',
    );
  if (codigo === 'DIVERGENCIA_PRECO_LPU') {
    fatos.push(
      'O preço unitário faturado foi de R$ ' +
        numero(f.vl_unitario_cobrado) +
        ', enquanto a LPU aplicável à execução indica R$ ' +
        numero(f.vl_unitario_vigente) +
        '. A diferença líquida do movimento, considerando também eventuais excessos de quantidade, é de R$ ' +
        numero(f.diferenca_total) +
        '.',
    );
  }
  if (codigo === 'QUANTIDADE_ACIMA_MEDICAO')
    fatos.push(
      'Quantidade medida: ' +
        numero(f.qtd_medida) +
        '. Faturamento acumulado: ' +
        numero(f.qtd_acumulada) +
        '. Excesso nesta parcela: ' +
        numero(f.qtd_excedente) +
        ' unidade(s), equivalente a R$ ' +
        numero(f.valor_excedente) +
        '.',
    );
  if (codigo === 'SLA_ABAIXO_META')
    fatos.push(
      'O nível de serviço registrado foi de ' +
        numero(f.sla) +
        '%, abaixo da meta de referência de ' +
        numero(f.meta_sla) +
        '%.',
    );
  const documento = a.anexos_juridicos.find((d) =>
    relacionado(d.conteudo_extraido_txt, f.cd_item_servico, codigo),
  );
  if (documento)
    fatos.push(
      'Referência documental para conferência: ' +
        documento.id_anexo +
        ' — ' +
        documento.nm_arquivo +
        '.',
    );
  else
    fatos.push(
      'Solicitamos também a indicação do instrumento contratual aplicável a este ponto.',
    );
  return {
    tema,
    documento: documento?.id_anexo,
    inicio: fatos.join('\n\n') + '\n\n',
    fim: '\n\nAtenciosamente,\nEquipe de Auditoria Contratual',
  };
}
export const instrucaoMinuta =
  'Redija apenas o parágrafo final de uma notificação de auditoria em português brasileiro. Peça esclarecimentos e documentos específicos pertinentes ao tema, em tom formal e neutro. No máximo duas frases. Não inclua números, valores, prazos, identificadores, referências legais, decisões, sanções, assunto, saudação ou assinatura. Use texto simples.';
