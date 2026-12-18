import { Wallet, ReceiptText, Landmark, ChartNoAxesColumn } from 'lucide-react';
import { Curvas } from './identidade';
import type { Contrato, Fatura } from './tipos';
import { moeda } from './moeda';

function Dinheiro({ valor }: { valor: string }) {
  const [inteiro, centavos] = moeda(valor).split(',');
  return (
    <span className="dinheiro">
      <small>R$ </small>
      {inteiro}
      <span>,{centavos}</span>
    </span>
  );
}
export function Resumo({
  contrato: c,
  fatura: f,
}: {
  contrato: Contrato;
  fatura?: Fatura;
}) {
  // Só a largura visual usa ponto flutuante. Os rótulos preservam os decimais do servidor.
  const maior = Math.max(
    Number(f?.total_calculado ?? 0),
    Number(f?.total_esperado ?? 0),
  );
  return (
    <div className="indicadores">
      <div className="metrica saldo">
        <Curvas />
        <div>
          <Wallet />
          Saldo disponível
        </div>
        <Dinheiro valor={c.saldo_real} />
      </div>
      <div className="metrica">
        <div>
          <Landmark />
          Teto atualizado
        </div>
        <Dinheiro valor={c.teto_atualizado} />
      </div>
      <div className="metrica">
        <div>
          <ReceiptText />
          Líquido SAP
        </div>
        <Dinheiro valor={c.total_liquido_sap} />
      </div>
      <figure className="comparacao">
        <figcaption>
          <ChartNoAxesColumn />
          Parcela · {f?.nr_doc_miro ?? 'Sem movimento'}
        </figcaption>
        {f?.total_calculado != null && f.total_esperado != null ? (
          [f.total_esperado, f.total_calculado].map((v, i) => (
            <div key={i}>
              <span>{i ? 'Faturado' : 'Previsto'}</span>
              <div className="trilho">
                <div
                  style={{
                    width: (maior > 0 ? (100 * Number(v)) / maior : 0) + '%',
                  }}
                />
              </div>
              <strong>R$ {moeda(v)}</strong>
            </div>
          ))
        ) : (
          <p className="sub">
            {f?.tp_movimento === 'ESTORNO'
              ? 'Crédito SAP de R$ ' + moeda(f.valor_liquido_sap)
              : 'Sem referência para comparação.'}
          </p>
        )}
      </figure>
    </div>
  );
}
