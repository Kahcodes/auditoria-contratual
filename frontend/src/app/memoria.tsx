import type { Fatura } from './tipos';
import { moeda } from './moeda';

const qtd = (n: string | null) => n?.replace('.', ',') ?? '—';
const reais = (n: string | null) => (n === null ? '—' : 'R$ ' + moeda(n));

export function Memoria({ f }: { f: Fatura }) {
  return (
    <section className="painel">
      <h2>Memória de cálculo</h2>
      <p className="sub">
        {f.nr_doc_miro} · {f.id_boletim_ref ?? 'Sem boletim'} ·{' '}
        {f.cd_item_servico ?? f.tp_movimento}
      </p>
      <dl className="conta">
        <div>
          <dt>Movimento SAP · {f.dt_emissao_nf}</dt>
          <dd>{reais(f.valor_liquido_sap)}</dd>
        </div>
        {f.tp_movimento === 'FATURA' && (
          <>
            <div>
              <dt>Execução do serviço</dt>
              <dd>{f.dt_execucao_servico ?? 'Pendente'}</dd>
            </div>
            <div>
              <dt>SLA atingido / meta</dt>
              <dd>{f.sla === null ? '—' : qtd(f.sla) + '% / 98%'}</dd>
            </div>
            <div>
              <dt>Acumulado / medido</dt>
              <dd>
                {qtd(f.qtd_acumulada)} / {qtd(f.qtd_medida)}
              </dd>
            </div>
            <div>
              <dt>
                Faturado nesta parcela
                <small>
                  {qtd(f.qtd_faturada)} × {reais(f.vl_unitario_cobrado)}
                </small>
              </dt>
              <dd>{reais(f.total_calculado)}</dd>
            </div>
            <div>
              <dt>
                Previsto para a parcela
                <small>
                  {f.total_esperado === null
                    ? 'Base de cálculo incompleta'
                    : qtd(f.qtd_coberta) + ' × ' + reais(f.vl_unitario_vigente)}
                </small>
              </dt>
              <dd>{reais(f.total_esperado)}</dd>
            </div>
            {f.qtd_excedente && f.qtd_excedente !== '0' && (
              <div>
                <dt>Excesso incluído · {qtd(f.qtd_excedente)} un.</dt>
                <dd>{reais(f.valor_excedente)}</dd>
              </div>
            )}
            <div className="resultado">
              <dt>Diferença líquida</dt>
              <dd>
                {f.diferenca_total === null
                  ? 'Pendente'
                  : reais(f.diferenca_total)}
              </dd>
            </div>
          </>
        )}
      </dl>
      {f.tp_movimento === 'ESTORNO' && (
        <p className="sub">
          O crédito recompõe o saldo. Sem vínculo com a cobrança original, os
          alertas permanecem inalterados.
        </p>
      )}
    </section>
  );
}
