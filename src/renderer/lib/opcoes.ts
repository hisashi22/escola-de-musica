import type { Opcao } from '../components/Form';

/** Converte entidades do contrato em opções de `<select>`; o id volta como string no DOM. */
export function opcoesDe<T extends { id: number }>(
  itens: readonly T[],
  rotulo: (item: T) => string
): Opcao[] {
  return itens.map((item) => ({ value: String(item.id), label: rotulo(item) }));
}

export function idOpcional(valor: string): number | undefined {
  return valor === '' ? undefined : Number(valor);
}
