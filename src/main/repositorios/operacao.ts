import type {
  EmprestimoDTO,
  LembreteDTO,
  ProdutoDTO,
  UsuarioDTO
} from '../../shared/tipos';
import type { StatusLembrete } from '../../shared/tipos';
import { RepositorioBase } from './RepositorioBase';

export class RepositorioEmprestimos extends RepositorioBase<EmprestimoDTO> {
  protected readonly tabela = 'emprestimos';
  protected readonly colunas = [
    'id',
    'instrumento_id',
    'aluno_id',
    'responsavel_usuario_id',
    'data_saida',
    'data_devolucao',
    'observacao',
    'criado_em'
  ] as const;

  listarAbertos(): EmprestimoDTO[] {
    const sql = `SELECT ${this.colunasParaLeitura} FROM ${this.tabela}
      WHERE data_devolucao IS NULL ORDER BY data_saida`;
    const linhas = this.preparar(sql).all() as Array<Record<string, unknown>>;
    return linhas.map((linha) => this.mapear(linha));
  }

  existeAbertoParaInstrumento(instrumentoId: number): boolean {
    const sql = `SELECT 1 AS existe FROM ${this.tabela}
      WHERE instrumento_id = ? AND data_devolucao IS NULL LIMIT 1`;
    return this.preparar(sql).get(instrumentoId) !== undefined;
  }
}

export class RepositorioProdutos extends RepositorioBase<ProdutoDTO> {
  protected readonly tabela = 'produtos';
  protected readonly colunas = [
    'id',
    'nome',
    'preco_usd_cents',
    'cotacao_usd_brl_micros',
    'cotacao_fonte',
    'cotacao_data',
    'justificativa_ajuste',
    'margem_bps',
    'preco_brl_cents',
    'estoque',
    'ativo',
    'criado_em',
    'atualizado_em'
  ] as const;
  protected readonly colunasBooleanas = ['ativo'] as const;
}

export class RepositorioUsuarios extends RepositorioBase<UsuarioDTO> {
  protected readonly tabela = 'usuarios';
  protected readonly colunas = [
    'id',
    'professor_id',
    'nome',
    'email',
    'senha_hash',
    'perfil',
    'ativo',
    'criado_em',
    'atualizado_em'
  ] as const;
  protected readonly colunasVisiveis = [
    'id',
    'professor_id',
    'nome',
    'email',
    'perfil',
    'ativo',
    'criado_em'
  ] as const;
  protected readonly colunasBooleanas = ['ativo'] as const;

  obterPorEmailComHash(email: string): { id: number; senhaHash: string } | undefined {
    const sql = 'SELECT id, senha_hash FROM usuarios WHERE email = ? COLLATE NOCASE';
    const linha = this.preparar(sql).get(email) as
      | { id: number; senha_hash: string }
      | undefined;
    return linha ? { id: linha.id, senhaHash: linha.senha_hash } : undefined;
  }
}

export interface DadosLembrete {
  aulaId: number;
  alunoId: number;
  canal: 'telegram';
  status: StatusLembrete;
  tentativas: number;
  enviadoEm?: string;
  detalhes?: string;
}

export class RepositorioLembretesLog extends RepositorioBase<LembreteDTO> {
  protected readonly tabela = 'lembretes_log';
  protected readonly colunas = [
    'id',
    'aula_id',
    'aluno_id',
    'canal',
    'status',
    'tentativas',
    'enviado_em',
    'detalhes',
    'criado_em'
  ] as const;
  /** `detalhes` é diagnóstico interno: nunca sai pela leitura do renderer. */
  protected readonly colunasVisiveis = [
    'id',
    'aula_id',
    'aluno_id',
    'canal',
    'status',
    'tentativas',
    'enviado_em',
    'criado_em'
  ] as const;

  obterPorAulaEAluno(aulaId: number, alunoId: number): LembreteDTO | undefined {
    const sql = `SELECT ${this.colunasParaLeitura} FROM ${this.tabela}
      WHERE aula_id = ? AND aluno_id = ?`;
    const linha = this.preparar(sql).get(aulaId, alunoId) as Record<string, unknown> | undefined;
    return linha ? this.mapear(linha) : undefined;
  }

  registrar(dados: DadosLembrete): number {
    const sql = `
      INSERT INTO lembretes_log
        (aula_id, aluno_id, canal, status, tentativas, enviado_em, detalhes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(aula_id, aluno_id) DO UPDATE SET
        status = excluded.status,
        tentativas = excluded.tentativas,
        enviado_em = excluded.enviado_em,
        detalhes = excluded.detalhes
      RETURNING id
    `;
    const linha = this.preparar(sql).get(
      dados.aulaId,
      dados.alunoId,
      dados.canal,
      dados.status,
      dados.tentativas,
      dados.enviadoEm ?? null,
      dados.detalhes ?? null
    ) as { id: number };
    return linha.id;
  }

  /** Remove apenas logs de lembretes anteriores ao corte; totalizadores não usam esta tabela. */
  excluirAte(corte: string): number {
    const sql = `DELETE FROM ${this.tabela} WHERE substr(criado_em, 1, 10) < ?`;
    return this.preparar(sql).run(corte).changes;
  }
}
