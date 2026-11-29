import { describe, expect, it } from 'vitest';
import { tomStatusAula, tomStatusMensalidade } from '../src/renderer/lib/badges';
import { ehTela, ITENS_NAVEGACAO } from '../src/renderer/lib/navegacao';

describe('navegação da interface', () => {
  it('esconde áreas sem permissão para o professor', () => {
    const visiveis = ITENS_NAVEGACAO.filter((item) => item.visivelPara.includes('professor')).map(
      (item) => item.id
    );
    expect(visiveis).toContain('dashboard');
    expect(visiveis).toContain('aulas');
    expect(visiveis).not.toContain('configuracoes');
    expect(visiveis).not.toContain('mensalidades');
  });

  it('reconhece apenas telas declaradas', () => {
    expect(ehTela('alunos')).toBe(true);
    expect(ehTela('inexistente')).toBe(false);
  });
});

describe('mapas visuais de status', () => {
  it('usa tons coerentes sem calcular regra de negócio', () => {
    expect(tomStatusAula('cancelada')).toBe('perigo');
    expect(tomStatusAula('agendada')).toBe('info');
    expect(tomStatusMensalidade('paga')).toBe('sucesso');
    expect(tomStatusMensalidade('atrasada')).toBe('perigo');
  });
});
