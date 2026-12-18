import { ScrollText } from 'lucide-react';
import type { Documento, Fatura } from './tipos';

function Literal({ doc }: { doc: Documento }) {
  return (
    <div className="mt-4">
      <p className="text-xs text-indigo-200 break-all">
        {doc.id_anexo} · {doc.nm_arquivo}
      </p>
      <blockquote className="mt-3 border-l-2 border-indigo-400 pl-4 text-sm leading-6 whitespace-pre-wrap">
        {doc.conteudo_extraido_txt}
      </blockquote>
      <p className="sub">Upload em {doc.dt_upload}</p>
    </div>
  );
}
export function Evidencia({
  docs,
  f,
  codigo,
}: {
  docs: Documento[];
  f: Fatura;
  codigo?: string;
}) {
  const ids = f.excecoes.find((e) => e.codigo === codigo)?.documentos ?? [];
  const sugeridos = docs.filter((d) => ids.includes(d.id_anexo));
  const outros = docs.filter((d) => !sugeridos.includes(d));
  return (
    <section className="painel">
      <h2>
        <ScrollText />
        Cláusula literal <span className="selo">GED</span>
      </h2>
      <p className="sub">
        {!docs.length
          ? 'Nenhum documento disponível.'
          : sugeridos.length
            ? 'Correspondência textual para revisão humana.'
            : codigo
              ? 'Nenhum vínculo textual encontrado para este alerta.'
              : 'Documentos do contrato'}
      </p>
      {(codigo ? sugeridos : docs).map((doc) => (
        <Literal key={doc.id_anexo} doc={doc} />
      ))}
      {codigo && outros.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-slate-300">
            Outros documentos do contrato ({outros.length})
          </summary>
          {outros.map((doc) => (
            <Literal key={doc.id_anexo} doc={doc} />
          ))}
        </details>
      )}
    </section>
  );
}
