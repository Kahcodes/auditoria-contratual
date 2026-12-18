import { relacionado } from '../domain/evidencia.js';
import { consolidarTimeline } from '../domain/timeline.js';
import {
  Inject,
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import {
  Prisma,
  type Contrato,
  type Evento,
  type Movimento,
} from '@prisma/client';
import { regrasCategoria } from '../domain/categoria.js';
import { resolverVigencia } from '../domain/vigencia.js';
import { PrismaService } from '../prisma.service.js';
import {
  criarAuditoriaDeContrato,
  precoFormatado,
  calcularTetoTotal,
  calcularTotalLiquidoSap,
  valorLiquidoMovimento,
  resolveLpuVigente,
} from '../domain/audit-engine.js';

function dataBr(date: Date) {
  return date.toISOString().slice(0, 10).split('-').reverse().join('/');
}

type Resumo = Contrato & {
  eventos: Evento[];
  movimentos: Pick<Movimento, 'tp_movimento' | 'vl_total_movimento'>[];
};

function resumo(c: Resumo) {
  const aditivos = c.eventos
    .filter((e) => e.tipo === 'ADITIVO_FINANCEIRO')
    .flatMap((e) => (e.valor === null ? [] : [e.valor]));
  const prazo = c.eventos.find((e) => e.tipo === 'PRORROGACAO' && e.fim)?.fim;
  const teto = calcularTetoTotal(c.teto_inicial, aditivos);
  const liquido = calcularTotalLiquidoSap(c.movimentos);
  return {
    cd_contrato: c.cd_contrato,
    cd_regional: c.cd_regional,
    cd_categoria: c.cd_categoria,
    dt_inicio_orig: dataBr(c.inicio),
    dt_fim_orig: dataBr(c.fim_original),
    dt_prorrogacao_fim: prazo ? dataBr(prazo) : null,
    vl_teto_inicial: c.teto_inicial.toFixed(2),
    aditivos_financeiros: aditivos.map((v) => v.toFixed(2)),
    ds_obs_juridica: c.observacao,
    teto_atualizado: teto.toFixed(2),
    total_liquido_sap: liquido.toFixed(2),
    saldo_real: teto.minus(liquido).toFixed(2),
  };
}

const camposDecisao = {
  acao: true,
  motivo: true,
  registradoEm: true,
  autor: { select: { login: true } },
} as const;
const dadosAuditoria = {
  eventos: { orderBy: { fim: { sort: 'desc', nulls: 'last' } } },
  movimentos: {
    include: {
      medicao: true,
      alertas: {
        include: {
          decisoes: {
            select: camposDecisao,
            orderBy: { registradoEm: 'desc' },
            take: 1,
          },
        },
      },
    },
    orderBy: [{ dt_emissao_nf: 'asc' }, { id: 'asc' }],
  },

  precos: { orderBy: [{ dt_inicio_vigencia: 'asc' }, { id_seq: 'asc' }] },
} satisfies Prisma.ContratoInclude;
type Dados = Prisma.ContratoGetPayload<{ include: typeof dadosAuditoria }>;
export type Escolha = {
  movimento_id: string;
  codigo: string;
  acao: 'APROVAR' | 'REJEITAR';
  motivo?: string;
};
const motivos = [
  'Falso positivo na medição',
  'Aditivo em tramitação',
  'Acordo operacional aprovado',
];

@Injectable()
export class ContractsService {
  constructor(@Inject(PrismaService) private db: PrismaService) {}
  async listar(cd_regional: string) {
    const contratos = await this.db.contrato.findMany({
      where: { cd_regional },
      orderBy: { cd_contrato: 'asc' },
      include: {
        eventos: { orderBy: { fim: { sort: 'desc', nulls: 'last' } } },
        movimentos: {
          select: { tp_movimento: true, vl_total_movimento: true },
        },
      },
    });
    return contratos.map(resumo);
  }
  async auditar(cd_contrato: string, cd_regional: string) {
    const c = await this.db.contrato.findUnique({
      where: { cd_contrato, cd_regional },
      include: {
        ...dadosAuditoria,
        documentos: { orderBy: [{ dt_upload: 'desc' }, { id_anexo: 'asc' }] },
      },
    });
    if (!c) throw new NotFoundException();
    const audit = this.calcular(c);
    return {
      ...audit,
      faturas_auditadas: audit.faturas_auditadas.map((f) => ({
        ...f,
        excecoes: f.excecoes.map((e) => ({
          ...e,
          documentos: c.documentos
            .filter((d) =>
              relacionado(d.conteudo_extraido_txt, f.cd_item_servico, e.codigo),
            )
            .map((d) => d.id_anexo),
        })),
      })),
      timeline_juridica: consolidarTimeline(c),
      anexos_juridicos: c.documentos.map((d) => ({
        ...d,
        dt_upload: dataBr(d.dt_upload),
      })),
    };
  }

  async excecoes(cd_regional: string) {
    const contratos = await this.db.contrato.findMany({
      where: { cd_regional },
      include: dadosAuditoria,
      orderBy: { cd_contrato: 'asc' },
    });
    return contratos.flatMap((c) =>
      this.calcular(c).faturas_auditadas.flatMap((f) =>
        f.excecoes.map((e) => ({
          cd_contrato: c.cd_contrato,
          movimento_id: f.movimento_id,
          nr_doc_miro: f.nr_doc_miro,
          ...e,
        })),
      ),
    );
  }

  async decidir(id: string, regional: string, autorId: string, body: Escolha) {
    if (
      typeof body?.movimento_id !== 'string' ||
      !body.movimento_id ||
      typeof body.codigo !== 'string' ||
      !['APROVAR', 'REJEITAR'].includes(body.acao)
    )
      throw new BadRequestException('Informe o movimento, o alerta e a ação.');
    if (body.acao === 'REJEITAR' && !motivos.includes(body.motivo ?? ''))
      throw new BadRequestException('Selecione um motivo válido.');
    const audit = await this.auditar(id, regional);
    const movimento = audit.faturas_auditadas.find(
      (f) => f.movimento_id === body.movimento_id,
    );
    if (!movimento)
      throw new NotFoundException('Movimento não encontrado neste contrato.');
    const alerta = movimento.excecoes.find((e) => e.codigo === body.codigo);
    if (!alerta)
      throw new BadRequestException('Alerta inválido para este movimento.');
    try {
      // Uma escrita aninhada é atômica. A chave movimento/código impede decisões simultâneas.
      const registro = await this.db.alerta.create({
        data: {
          movimentoId: movimento.movimento_id,
          codigo: alerta.codigo,
          decisoes: {
            create: {
              autorId,
              acao: body.acao,
              motivo: body.acao === 'REJEITAR' ? body.motivo : null,
            },
          },
        },
        select: { decisoes: { select: camposDecisao } },
      });
      return { ok: true, decisao: registro.decisoes[0] };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException('Este alerta já foi decidido.');
      throw error;
    }
  }

  private calcular(c: Dados) {
    const { cd_contrato } = c;
    const contrato = resumo(c);
    const precos = c.precos.map((p) => ({
      ...p,
      dt_inicio_vigencia: dataBr(p.dt_inicio_vigencia),
      dt_fim_vigencia: p.dt_fim_vigencia ? dataBr(p.dt_fim_vigencia) : null,
    }));
    const verificarVigencia = resolverVigencia(c);
    const auditarFatura = criarAuditoriaDeContrato(
      regrasCategoria(c.cd_categoria),
    );
    const itens = c.movimentos.map(({ medicao: m, ...f }) => {
      const medicao = m
        ? { ...m, dt_execucao_servico: dataBr(m.dt_execucao_servico) }
        : undefined;
      const preco =
        medicao && f.tp_movimento === 'FATURA'
          ? resolveLpuVigente(
              precos,
              cd_contrato,
              medicao.cd_item_servico,
              medicao.dt_execucao_servico,
            )
          : null;
      const item = auditarFatura(f, medicao, preco);
      const vigencia =
        m && f.tp_movimento === 'FATURA'
          ? verificarVigencia(m.dt_execucao_servico, f.dt_emissao_nf)
          : null;
      const alertas = [...item.alertas];
      if (
        vigencia &&
        vigencia !== 'VIGENTE' &&
        vigencia !== 'FATURAMENTO_RESIDUAL'
      )
        alertas.push(vigencia);
      return {
        movimento_id: f.id,
        cd_item_servico: m?.cd_item_servico ?? null,
        preco_vigente_id: preco?.id_seq ?? null,
        dt_emissao_nf: dataBr(f.dt_emissao_nf),
        valor_liquido_sap: valorLiquidoMovimento(f).toFixed(2),
        id_boletim_ref: f.id_boletim_ref,
        ...item,
        vigencia,
        alertas,
        possui_excecao: alertas.length > 0,
        excecoes: alertas.map((mensagem) => {
          const codigo = mensagem.split(' ')[0];
          const decisao =
            f.alertas.find((a) => a.codigo === codigo)?.decisoes[0] ?? null;
          return { codigo, mensagem, decisao };
        }),
        vl_unitario_cobrado: precoFormatado(item.vl_unitario_cobrado),
        vl_unitario_vigente:
          item.vl_unitario_vigente === null
            ? null
            : precoFormatado(item.vl_unitario_vigente),
        qtd_faturada: item.qtd_faturada.toFixed(),
        qtd_coberta: item.qtd_coberta?.toFixed() ?? null,
        total_esperado: item.total_esperado
          ? precoFormatado(item.total_esperado)
          : null,
        total_calculado: item.total_calculado
          ? precoFormatado(item.total_calculado)
          : null,
        sla: m?.pct_sla_atingido.toFixed() ?? null,
        qtd_medida: item.qtd_medida?.toFixed() ?? null,
        qtd_acumulada: item.qtd_acumulada?.toFixed() ?? null,
        qtd_excedente: item.qtd_excedente?.toFixed() ?? null,
        valor_excedente: item.valor_excedente.toFixed(2),
        diferenca_sap: item.diferenca_sap?.toFixed(2) ?? null,
        diferenca_total: item.diferenca_total?.toFixed(2) ?? null,
        dt_execucao_servico: medicao?.dt_execucao_servico ?? null,
      };
    });
    return {
      contrato,
      teto_atualizado: contrato.teto_atualizado,
      total_liquido_sap: contrato.total_liquido_sap,
      timeline_lpu: precos.map((p) => ({
        ...p,
        vl_unitario: precoFormatado(p.vl_unitario),
      })),
      faturas_auditadas: itens,
    };
  }
}
