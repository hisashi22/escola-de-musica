import type { EstornoDTO, MensalidadeDTO, PagamentoDTO } from '../../shared/tipos';
import { RepositorioBase } from './RepositorioBase';

export class RepositorioMensalidades extends RepositorioBase<MensalidadeDTO> {
  protected readonly tabela = 'mensalidades';
  protected readonly colunas = [
    'id',
    'aluno_id',
    'competencia',
    'valor_cents',
    'vencimento',
    'status',
    'cancelada_em',
    'cancelada_por_usuario_id',
    'cancelamento_justificativa',
    'criado_em',
    'atualizado_em'
  ] as const;

  listarPorAluno(alunoId: number): MensalidadeDTO[] {
    const sql = `SELECT ${this.colunasParaLeitura} FROM ${this.tabela}
      WHERE aluno_id = ? ORDER BY vencimento`;
    const linhas = this.preparar(sql).all(alunoId) as Array<Record<string, unknown>>;
    return linhas.map((linha) => this.mapear(linha));
  }

  listarAteVencimento(vencimento: string): MensalidadeDTO[] {
    const sql = `SELECT ${this.colunasParaLeitura} FROM ${this.tabela}
      WHERE vencimento <= ? ORDER BY vencimento, id`;
    const linhas = this.preparar(sql).all(vencimento) as Array<Record<string, unknown>>;
    return linhas.map((linha) => this.mapear(linha));
  }

  atualizarStatus(id: number, status: MensalidadeDTO['status']): boolean {
    return this.atualizar(id, { status });
  }

  registrarCancelamento(
    id: number,
    dados: { canceladaEm: string; usuarioId: number; justificativa: string }
  ): boolean {
    return this.atualizar(id, {
      status: 'cancelada',
      cancelada_em: dados.canceladaEm,
      cancelada_por_usuario_id: dados.usuarioId,
      cancelamento_justificativa: dados.justificativa
    });
  }
}

export class RepositorioPagamentos extends RepositorioBase<PagamentoDTO> {
  protected readonly tabela = 'pagamentos';
  protected readonly colunas = [
    'id',
    'mensalidade_id',
    'valor_pago_cents',
    'data_pagamento',
    'metodo',
    'observacao',
    'criado_em'
  ] as const;

  somarPorMensalidade(mensalidadeId: number): number {
    const sql = `SELECT COALESCE(SUM(valor_pago_cents), 0) AS total
      FROM ${this.tabela} WHERE mensalidade_id = ?`;
    const linha = this.preparar(sql).get(mensalidadeId) as { total: number } | undefined;
    return linha?.total ?? 0;
  }
}

export class RepositorioEstornos extends RepositorioBase<EstornoDTO> {
  protected readonly tabela = 'estornos';
  protected readonly colunas = [
    'id',
    'pagamento_id',
    'valor_cents',
    'data_estorno',
    'usuario_id',
    'justificativa',
    'metodo',
    'criado_em'
  ] as const;

  somarPorPagamento(pagamentoId: number): number {
    const sql = `SELECT COALESCE(SUM(valor_cents), 0) AS total
      FROM ${this.tabela} WHERE pagamento_id = ?`;
    const linha = this.preparar(sql).get(pagamentoId) as { total: number } | undefined;
    return linha?.total ?? 0;
  }

  somarPorMensalidade(mensalidadeId: number): number {
    const sql = `SELECT COALESCE(SUM(e.valor_cents), 0) AS total
      FROM ${this.tabela} e
      JOIN pagamentos p ON p.id = e.pagamento_id
      WHERE p.mensalidade_id = ?`;
    const linha = this.preparar(sql).get(mensalidadeId) as { total: number } | undefined;
    return linha?.total ?? 0;
  }
}
