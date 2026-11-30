import { describe, expect, it } from 'vitest';
import { podeRealizar } from '../src/renderer/lib/permissoesUi';

describe('visibilidade de ações na interface', () => {
  it('mostra ações estruturais apenas para administrador', () => {
    expect(podeRealizar('admin', 'excluirAluno')).toBe(true);
    expect(podeRealizar('recepcionista', 'excluirAluno')).toBe(false);
    expect(podeRealizar('professor', 'gerenciarEstrutura')).toBe(false);
  });

  it('esconde financeiro do professor, mas permite aulas e tradução indireta', () => {
    expect(podeRealizar('professor', 'gerenciarFinanceiro')).toBe(false);
    expect(podeRealizar('professor', 'gerenciarAulas')).toBe(true);
    expect(podeRealizar('recepcionista', 'gerenciarFinanceiro')).toBe(true);
    expect(podeRealizar('recepcionista', 'excluirPagamento')).toBe(false);
  });

  it('cancelamento e estorno seguem os perfis aprovados', () => {
    expect(podeRealizar('admin', 'cancelarMensalidade')).toBe(true);
    expect(podeRealizar('recepcionista', 'cancelarMensalidade')).toBe(true);
    expect(podeRealizar('professor', 'cancelarMensalidade')).toBe(false);
    expect(podeRealizar('admin', 'estornarPagamento')).toBe(true);
    expect(podeRealizar('recepcionista', 'estornarPagamento')).toBe(false);
    expect(podeRealizar(undefined, 'estornarPagamento')).toBe(false);
  });

  it('sem sessão hidratada não mostra nenhuma ação', () => {
    expect(podeRealizar(undefined, 'gerenciarAlunos')).toBe(false);
    expect(podeRealizar(undefined, 'processarLembretes')).toBe(false);
  });
});
