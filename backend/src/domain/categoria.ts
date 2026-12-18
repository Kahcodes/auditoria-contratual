export type RegrasCategoria = Readonly<{ metaSla: number }>;
export const padrao: RegrasCategoria = { metaSla: 98 };

// Sem exceções contratuais documentadas, ambas seguem o padrão.
const categorias = new Map<string, RegrasCategoria>([
  ['MANUTENCAO_EQUIP', padrao],
  ['FACILITIES_LIMPEZA', padrao],
]);

export function regrasCategoria(codigo: string): RegrasCategoria {
  return categorias.get(codigo) ?? padrao;
}
