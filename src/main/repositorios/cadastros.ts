import type {
  AlunoDTO,
  InstrumentoDTO,
  InstrumentoEstudoDTO,
  ProfessorDTO
} from '../../shared/tipos';
import { RepositorioBase } from './RepositorioBase';

export const NOME_ANONIMIZADO = 'ALUNO ANONIMIZADO';

export class RepositorioAlunos extends RepositorioBase<AlunoDTO> {
  protected readonly tabela = 'alunos';
  protected readonly colunas = [
    'id',
    'nome',
    'email',
    'telefone',
    'cep',
    'logradouro',
    'numero',
    'complemento',
    'bairro',
    'cidade',
    'uf',
    'opt_in_lembrete',
    'telegram_chat_id',
    'consentimento_em',
    'ativo',
    'criado_em',
    'atualizado_em'
  ] as const;
  protected readonly colunasBooleanas = ['opt_in_lembrete', 'ativo'] as const;

  /** Inativos cuja última movimentação (financeira ou cadastro) é anterior ao corte. */
  listarParaAnonimizacao(corte: string): Array<{ id: number; ultimaMovimentacao: string }> {
    const sql = `
      WITH movimentacoes AS (
        SELECT aluno_id, substr(data, 1, 10) AS data FROM (
          SELECT aluno_id, vencimento AS data FROM mensalidades
          UNION ALL SELECT aluno_id, substr(criado_em, 1, 10) FROM mensalidades
          UNION ALL SELECT aluno_id, substr(atualizado_em, 1, 10) FROM mensalidades
          UNION ALL SELECT m.aluno_id, p.data_pagamento FROM pagamentos p
            JOIN mensalidades m ON m.id = p.mensalidade_id
          UNION ALL SELECT m.aluno_id, substr(p.criado_em, 1, 10) FROM pagamentos p
            JOIN mensalidades m ON m.id = p.mensalidade_id
          UNION ALL SELECT m.aluno_id, e.data_estorno FROM estornos e
            JOIN pagamentos p ON p.id = e.pagamento_id
            JOIN mensalidades m ON m.id = p.mensalidade_id
          UNION ALL SELECT m.aluno_id, substr(e.criado_em, 1, 10) FROM estornos e
            JOIN pagamentos p ON p.id = e.pagamento_id
            JOIN mensalidades m ON m.id = p.mensalidade_id
          UNION ALL SELECT id AS aluno_id, substr(criado_em, 1, 10) AS data FROM alunos
          UNION ALL SELECT id AS aluno_id, substr(atualizado_em, 1, 10) AS data FROM alunos
        )
      )
      SELECT a.id, MAX(mov.data) AS ultimaMovimentacao
      FROM alunos a
      JOIN movimentacoes mov ON mov.aluno_id = a.id
      WHERE a.ativo = 0 AND a.nome <> ?
      GROUP BY a.id
      HAVING ultimaMovimentacao < ?
      ORDER BY a.id`;
    const linhas = this.preparar(sql).all(NOME_ANONIMIZADO, corte) as Array<{
      id: number;
      ultimaMovimentacao: string;
    }>;
    return linhas;
  }

  /** Substitui dados pessoais por valores neutros; os totalizadores financeiros ficam intactos. */
  anonimizar(id: number, agoraIso: string): boolean {
    return this.atualizar(id, {
      nome: NOME_ANONIMIZADO,
      email: null,
      telefone: null,
      cep: '00000000',
      logradouro: 'REMOVIDO',
      numero: '0',
      complemento: null,
      bairro: 'REMOVIDO',
      cidade: 'REMOVIDO',
      uf: 'XX',
      opt_in_lembrete: false,
      telegram_chat_id: null,
      consentimento_em: null,
      atualizado_em: agoraIso
    });
  }
}

export class RepositorioProfessores extends RepositorioBase<ProfessorDTO> {
  protected readonly tabela = 'professores';
  protected readonly colunas = [
    'id',
    'nome',
    'email',
    'telefone',
    'especialidade',
    'ativo',
    'criado_em',
    'atualizado_em'
  ] as const;
  protected readonly colunasBooleanas = ['ativo'] as const;
}

export class RepositorioInstrumentos extends RepositorioBase<InstrumentoDTO> {
  protected readonly tabela = 'instrumentos';
  protected readonly colunas = [
    'id',
    'nome',
    'categoria',
    'numero_serie',
    'estado',
    'disponivel',
    'ativo',
    'criado_em',
    'atualizado_em'
  ] as const;
  protected readonly colunasBooleanas = ['disponivel', 'ativo'] as const;

  definirDisponibilidade(id: number, disponivel: boolean): boolean {
    return this.atualizar(id, { disponivel });
  }
}

export class RepositorioInstrumentosEstudo extends RepositorioBase<InstrumentoEstudoDTO> {
  protected readonly tabela = 'instrumentos_estudo';
  protected readonly colunas = [
    'id',
    'nome',
    'descricao',
    'criado_em',
    'atualizado_em'
  ] as const;
}
