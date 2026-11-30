import {
  atualizarMensalidadeSchema,
  atualizarPagamentoSchema,
  calcularSaldoSchema,
  criarMensalidadeSchema,
  criarPagamentoSchema,
  listarAtrasadasSchema
} from '../../shared/schemas';
import type {
  AtualizarMensalidadeInput,
  AtualizarPagamentoInput,
  CriarMensalidadeInput,
  CriarPagamentoInput,
  ListaAtrasadosDTO,
  MensalidadeDTO,
  PagamentoDTO,
  SaldoMensalidadeDTO,
  StatusMensalidade
} from '../../shared/tipos';
import { erroValidacao } from '../erros';
import type { ContextoServicos } from './contexto';
import { diasEntre } from './relogio';
import { ServicoCrud } from './ServicoCrud';

export class ServicoMensalidades extends ServicoCrud<
  MensalidadeDTO,
  CriarMensalidadeInput,
  AtualizarMensalidadeInput
> {
  protected readonly repositorio;
  protected readonly entidade = 'Mensalidade';
  protected readonly mapa = {
    alunoId: 'aluno_id',
    competencia: 'competencia',
    valorCents: 'valor_cents',
    vencimento: 'vencimento'
  } as const;

  constructor(private readonly ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.mensalidades;
  }

  protected validarCriar(entrada: unknown): CriarMensalidadeInput {
    const dados = criarMensalidadeSchema.parse(entrada);
    this.validarAluno(dados.alunoId);
    return dados;
  }

  protected validarAtualizar(entrada: unknown): {
    id: number;
    dados: AtualizarMensalidadeInput;
  } {
    const { id, ...dados } = atualizarMensalidadeSchema.parse(entrada);
    return { id, dados };
  }

  protected dadosAdicionaisCriar(dados: CriarMensalidadeInput): Record<string, unknown> {
    return {
      status: this.statusDerivado('aberta', dados.valorCents, dados.vencimento < this.ctx.relogio.hoje())
    };
  }

  protected dadosAdicionaisAtualizar(
    _id: number,
    dados: AtualizarMensalidadeInput
  ): Record<string, never> {
    if (dados.alunoId !== undefined) {
      this.validarAluno(dados.alunoId);
    }
    return {};
  }

  atualizar(entrada: unknown): MensalidadeDTO {
    const atualizado = super.atualizar(entrada);
    this.recalcularStatus(atualizado.id);
    return this.obter(atualizado.id);
  }

  calcularSaldo(entrada: unknown): SaldoMensalidadeDTO {
    const { mensalidadeId } = calcularSaldoSchema.parse(entrada);
    return this.saldo(this.obter(mensalidadeId));
  }

  listarAtrasadas(entrada: unknown = {}): ListaAtrasadosDTO[] {
    const { ate } = listarAtrasadasSchema.parse(entrada);
    const limite = ate ?? this.ctx.relogio.hoje();
    const resultado: ListaAtrasadosDTO[] = [];

    for (const mensalidade of this.ctx.repositorios.mensalidades.listarAteVencimento(limite)) {
      const saldo = this.saldo(mensalidade);
      if (!saldo.atrasada) {
        continue;
      }
      const aluno = this.ctx.repositorios.alunos.obter(mensalidade.alunoId);
      if (aluno) {
        resultado.push({ aluno, mensalidade, saldo });
      }
    }

    return resultado;
  }

  /** Persiste o status derivado; chamado após criar/alterar/excluir pagamento. */
  recalcularStatus(mensalidadeId: number): void {
    const mensalidade = this.obter(mensalidadeId);
    const saldo = this.saldo(mensalidade);
    if (mensalidade.status !== saldo.status) {
      this.repositorio.atualizarStatus(mensalidadeId, saldo.status);
    }
  }

  private saldo(mensalidade: MensalidadeDTO): SaldoMensalidadeDTO {
    const pagoCents = this.ctx.repositorios.pagamentos.somarPorMensalidade(mensalidade.id);
    const saldoCents = Math.max(0, mensalidade.valorCents - pagoCents);
    const hoje = this.ctx.relogio.hoje();
    const vencida = mensalidade.vencimento < hoje;
    const atrasada = vencida && saldoCents > 0 && mensalidade.status !== 'cancelada';

    return {
      mensalidadeId: mensalidade.id,
      valorCents: mensalidade.valorCents,
      pagoCents,
      saldoCents,
      atrasada,
      diasAtraso: atrasada ? diasEntre(mensalidade.vencimento, hoje) : 0,
      status: this.statusDerivado(mensalidade.status, saldoCents, vencida)
    };
  }

  private statusDerivado(
    anterior: StatusMensalidade,
    saldoCents: number,
    vencida: boolean
  ): StatusMensalidade {
    if (anterior === 'cancelada') {
      return 'cancelada';
    }
    if (saldoCents <= 0) {
      return 'paga';
    }
    return vencida ? 'atrasada' : 'aberta';
  }

  private validarAluno(alunoId: number): void {
    const aluno = this.ctx.repositorios.alunos.obter(alunoId);
    if (!aluno || !aluno.ativo) {
      throw erroValidacao('Aluno inexistente ou inativo.');
    }
  }
}

export class ServicoPagamentos extends ServicoCrud<
  PagamentoDTO,
  CriarPagamentoInput,
  AtualizarPagamentoInput
> {
  protected readonly repositorio;
  protected readonly entidade = 'Pagamento';
  protected readonly mapa = {
    mensalidadeId: 'mensalidade_id',
    valorPagoCents: 'valor_pago_cents',
    dataPagamento: 'data_pagamento',
    metodo: 'metodo',
    observacao: 'observacao'
  } as const;

  constructor(
    private readonly ctx: ContextoServicos,
    private readonly recalcular: (mensalidadeId: number) => void
  ) {
    super();
    this.repositorio = ctx.repositorios.pagamentos;
  }

  criar(entrada: unknown): PagamentoDTO {
    return this.repositorio.transacionar(() => {
      const criado = super.criar(entrada);
      this.recalcular(criado.mensalidadeId);
      return criado;
    });
  }

  protected validarCriar(entrada: unknown): CriarPagamentoInput {
    const dados = criarPagamentoSchema.parse(entrada);
    this.validarMensalidade(dados.mensalidadeId);
    this.validarValorPagamento(dados.mensalidadeId, dados.valorPagoCents);
    return dados;
  }

  protected validarAtualizar(entrada: unknown): { id: number; dados: AtualizarPagamentoInput } {
    const { id, ...dados } = atualizarPagamentoSchema.parse(entrada);
    return { id, dados };
  }

  protected dadosAdicionaisAtualizar(
    id: number,
    dados: AtualizarPagamentoInput
  ): Record<string, never> {
    if (dados.mensalidadeId !== undefined) {
      this.validarMensalidade(dados.mensalidadeId);
    }
    if (dados.valorPagoCents !== undefined) {
      const mensalidadeId = dados.mensalidadeId ?? this.obter(id).mensalidadeId;
      this.validarValorPagamento(mensalidadeId, dados.valorPagoCents, id);
    }
    return {};
  }

  atualizar(entrada: unknown): PagamentoDTO {
    const anterior = this.obter(this.validarAtualizar(entrada).id);
    const atualizado = super.atualizar(entrada);
    this.recalcular(anterior.mensalidadeId);
    this.recalcular(atualizado.mensalidadeId);
    return atualizado;
  }

  excluir(id: unknown): { id: number } {
    const anterior = this.obter(id);
    const resultado = super.excluir(id);
    this.recalcular(anterior.mensalidadeId);
    return resultado;
  }

  private validarValorPagamento(
    mensalidadeId: number,
    valorPagoCents: number,
    pagamentoId?: number
  ): void {
    const mensalidade = this.ctx.repositorios.mensalidades.obter(mensalidadeId);
    if (!mensalidade) {
      throw erroValidacao('Mensalidade inexistente.');
    }

    const pagoCents = this.ctx.repositorios.pagamentos.somarPorMensalidade(mensalidadeId);
    const valorAnterior =
      pagamentoId === undefined ? 0 : this.obter(pagamentoId).valorPagoCents;
    const saldoCents = Math.max(0, mensalidade.valorCents - (pagoCents - valorAnterior));

    if (valorPagoCents > saldoCents) {
      throw erroValidacao('Valor excede o saldo em aberto da mensalidade.');
    }
  }

  private validarMensalidade(mensalidadeId: number): void {
    const mensalidade = this.ctx.repositorios.mensalidades.obter(mensalidadeId);
    if (!mensalidade) {
      throw erroValidacao('Mensalidade inexistente.');
    }
    if (mensalidade.status === 'cancelada') {
      throw erroValidacao('Não é possível pagar uma mensalidade cancelada.');
    }
  }
}
