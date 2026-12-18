// Mantém todas as casas decimais enviadas pela API.
export function moeda(valor: string) {
  const [inteiro, fracao] = valor.split('.');
  return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + fracao;
}
