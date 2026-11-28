import type { AulaDTO, MatriculaDTO, TurmaDTO } from '../../shared/tipos';
import { RepositorioBase } from './RepositorioBase';

export class RepositorioTurmas extends RepositorioBase<TurmaDTO> {
  protected readonly tabela = 'turmas';
  protected readonly colunas = [
    'id',
    'nome',
    'professor_id',
    'instrumento_estudo_sugerido_id',
    'tipo',
    'dia_semana',
    'horario',
    'capacidade',
    'ativa',
    'criado_em',
    'atualizado_em'
  ] as const;
  protected readonly colunasBooleanas = ['ativa'] as const;

  listarPorProfessor(professorId: number): TurmaDTO[] {
    const sql = `${this.selectBase()} WHERE professor_id = ? ORDER BY id`;
    const linhas = this.preparar(sql).all(professorId) as Array<Record<string, unknown>>;
    return linhas.map((linha) => this.mapear(linha));
  }

  private selectBase(): string {
    return `SELECT ${this.colunasParaLeitura} FROM ${this.tabela}`;
  }
}

export class RepositorioMatriculas extends RepositorioBase<MatriculaDTO> {
  protected readonly tabela = 'matriculas';
  protected readonly colunas = [
    'id',
    'aluno_id',
    'turma_id',
    'instrumento_estudo_id',
    'data_matricula',
    'ativa',
    'criado_em',
    'atualizado_em'
  ] as const;
  protected readonly colunasBooleanas = ['ativa'] as const;

  existeAlunoNaTurma(alunoId: number, turmaId: number, excetoId?: number): boolean {
    const sql = `SELECT 1 AS existe FROM matriculas
      WHERE aluno_id = ? AND turma_id = ? AND id <> ? LIMIT 1`;
    return this.preparar(sql).get(alunoId, turmaId, excetoId ?? -1) !== undefined;
  }

  contarAtivasPorTurma(turmaId: number): number {
    const sql = 'SELECT COUNT(*) AS total FROM matriculas WHERE turma_id = ? AND ativa = 1';
    const linha = this.preparar(sql).get(turmaId) as { total: number } | undefined;
    return linha?.total ?? 0;
  }
}

export class RepositorioAulas extends RepositorioBase<AulaDTO> {
  protected readonly tabela = 'aulas';
  protected readonly colunas = [
    'id',
    'turma_id',
    'data',
    'horario',
    'status',
    'criado_em',
    'atualizado_em'
  ] as const;

  listarPorPeriodo(inicio: string, fim: string): AulaDTO[] {
    const sql = `SELECT ${this.colunasParaLeitura} FROM ${this.tabela}
      WHERE data BETWEEN ? AND ? ORDER BY data, horario`;
    const linhas = this.preparar(sql).all(inicio, fim) as Array<Record<string, unknown>>;
    return linhas.map((linha) => this.mapear(linha));
  }
}
