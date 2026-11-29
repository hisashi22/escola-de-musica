/** Fábrica de máscaras para campos controlados. */
import { mascaraCep, mascaraTelefone, somenteDigitos } from '../lib/formato';

export function useMask(): {
  cep(valor: string): string;
  telefone(valor: string): string;
  digitos(valor: string): string;
} {
  return {
    cep: mascaraCep,
    telefone: mascaraTelefone,
    digitos: somenteDigitos
  };
}
