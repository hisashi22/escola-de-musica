import type { EmprestimoDTO } from '../../shared/tipos';
import { somarDias, type Relogio } from './relogio';

/** Prazo funcional adotado em D-AJ6: 7 dias corridos, sem penalidade automática. */
export const PRAZO_EMPRESTIMO_DIAS = 7;

/**
 * Regra de prazo/atraso de empréstimo. Os campos são calculados no service e
 * devolvidos no DTO; nenhuma coluna nova é gravada no banco (issue #8).
 */
export class ServicoPrazoEmprestimo {
  constructor(private readonly relogio: Relogio) {}

  decorar(emprestimo: EmprestimoDTO): EmprestimoDTO {
    const previsaoDevolucao = somarDias(emprestimo.dataSaida, PRAZO_EMPRESTIMO_DIAS);
    const aberto = emprestimo.dataDevolucao === undefined;
    return {
      ...emprestimo,
      previsaoDevolucao,
      atrasado: aberto && this.relogio.hoje() > previsaoDevolucao
    };
  }
}
