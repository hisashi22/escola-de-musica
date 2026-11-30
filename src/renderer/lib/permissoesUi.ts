/** Visibilidade de ações na interface. Espelha docs/seguranca.md; a decisão final é do backend. */

import type { Perfil } from '../../shared/tipos';

export type AcaoUi =
  | 'verDashboardCompleto'
  | 'gerenciarAlunos'
  | 'excluirAluno'
  | 'excluirEstrutura'
  | 'gerenciarEstrutura'
  | 'gerenciarAulas'
  | 'gerenciarFinanceiro'
  | 'cancelarMensalidade'
  | 'excluirPagamento'
  | 'estornarPagamento'
  | 'gerenciarEmprestimos'
  | 'excluirEmprestimo'
  | 'processarLembretes'
  | 'verLogLembretes'
  | 'gerenciarUsuarios';

const MATRIZ: Readonly<Record<AcaoUi, readonly Perfil[]>> = {
  verDashboardCompleto: ['admin', 'recepcionista'],
  gerenciarAlunos: ['admin', 'professor', 'recepcionista'],
  excluirAluno: ['admin'],
  excluirEstrutura: ['admin'],
  gerenciarEstrutura: ['admin', 'recepcionista'],
  gerenciarAulas: ['admin', 'professor', 'recepcionista'],
  gerenciarFinanceiro: ['admin', 'recepcionista'],
  cancelarMensalidade: ['admin', 'recepcionista'],
  excluirPagamento: ['admin'],
  estornarPagamento: ['admin'],
  gerenciarEmprestimos: ['admin', 'recepcionista'],
  excluirEmprestimo: ['admin'],
  processarLembretes: ['admin'],
  verLogLembretes: ['admin', 'recepcionista'],
  gerenciarUsuarios: ['admin']
};

/** Sem perfil (antes da hidratação da sessão) não mostramos nenhuma ação. */
export function podeRealizar(perfil: Perfil | undefined, acao: AcaoUi): boolean {
  return perfil ? MATRIZ[acao].includes(perfil) : false;
}
