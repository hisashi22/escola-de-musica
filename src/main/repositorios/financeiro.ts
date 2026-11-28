import type { MensalidadeDTO, PagamentoDTO } from '../../shared/tipos';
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
