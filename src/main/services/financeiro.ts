import {
  atualizarMensalidadeSchema,
  atualizarPagamentoSchema,
  calcularSaldoSchema,
  cancelarMensalidadeSchema,
  criarMensalidadeSchema,
  criarPagamentoSchema,
  estornarPagamentoSchema,
  listarAtrasadasSchema
} from '../../shared/schemas';
import type {
  AtualizarMensalidadeInput,
  AtualizarPagamentoInput,
  CriarMensalidadeInput,
  CriarPagamentoInput,
  EstornoDTO,
  ListaAtrasadosDTO,
  MensalidadeDTO,
  PagamentoDTO,
  SaldoMensalidadeDTO,
  StatusMensalidade
} from '../../shared/tipos';
import { erroConflito, erroNaoEncontrado, erroValidacao } from '../erros';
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

  /** Cancelamento definido na issue #8: auditoria, sem apagar o registro. */
  cancelar(entrada: unknown, usuarioId: number): MensalidadeDTO {
    const { id, justificativa } = cancelarMensalidadeSchema.parse(entrada);
    return this.repositorio.transacionar(() => {
      const mensalidade = this.obter(id);
      if (mensalidade.status === 'cancelada') {
        throw erroConflito('Esta mensalidade já está cancelada.');
      }

      this.repositorio.registrarCancelamento(id, {
        canceladaEm: this.ctx.relogio.agoraIso(),
        usuarioId,
        justificativa
      });
      return this.obter(id);
    });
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
    const pagoBrutoCents = this.ctx.repositorios.pagamentos.somarPorMensalidade(mensalidade.id);
    const estornadoCents = this.ctx.repositorios.estornos.somarPorMensalidade(mensalidade.id);
    const pagoCents = Math.max(0, pagoBrutoCents - estornadoCents);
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
    const anterior = this.obter(id);
    const estornado = this.ctx.repositorios.estornos.somarPorPagamento(id);

    if (dados.mensalidadeId !== undefined) {
      this.validarMensalidade(dados.mensalidadeId);
    }
    if (estornado > 0) {
      if (dados.mensalidadeId !== undefined && dados.mensalidadeId !== anterior.mensalidadeId) {
        throw erroValidacao('Pagamento com estorno não pode mudar de mensalidade.');
      }
      if (dados.valorPagoCents !== undefined && dados.valorPagoCents < estornado) {
        throw erroValidacao('Valor do pagamento não pode ser menor que o total estornado.');
      }
    }
    if (dados.valorPagoCents !== undefined) {
      const mensalidadeId = dados.mensalidadeId ?? anterior.mensalidadeId;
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
    if (this.ctx.repositorios.estornos.somarPorPagamento(anterior.id) > 0) {
      throw erroConflito('Não é possível excluir um pagamento que possui estorno.');
    }
    const resultado = super.excluir(id);
    this.recalcular(anterior.mensalidadeId);
    return resultado;
  }

  /** Estorno dedicado: valor positivo, limitado ao pago ainda não estornado. */
  estornar(entrada: unknown, usuarioId: number): EstornoDTO {
    const { pagamentoId, valorCents, justificativa, metodo } =
      estornarPagamentoSchema.parse(entrada);

    return this.repositorio.transacionar(() => {
      const pagamento = this.obter(pagamentoId);
      const disponivelCents =
        pagamento.valorPagoCents - this.ctx.repositorios.estornos.somarPorPagamento(pagamentoId);

      if (valorCents > disponivelCents) {
        throw erroValidacao('Valor excede o saldo disponível para estorno.');
      }

      const estornoId = this.ctx.repositorios.estornos.criar({
        pagamento_id: pagamentoId,
        valor_cents: valorCents,
        data_estorno: this.ctx.relogio.hoje(),
        usuario_id: usuarioId,
        justificativa,
        ...(metodo === undefined ? {} : { metodo })
      });

      this.recalcular(pagamento.mensalidadeId);
      const criado = this.ctx.repositorios.estornos.obter(estornoId);
      if (!criado) {
        throw erroNaoEncontrado('Estorno');
      }
      return criado;
    });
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

    const pagoBrutoCents = this.ctx.repositorios.pagamentos.somarPorMensalidade(mensalidadeId);
    const estornadoCents = this.ctx.repositorios.estornos.somarPorMensalidade(mensalidadeId);
    const valorAnterior =
      pagamentoId === undefined ? 0 : this.obter(pagamentoId).valorPagoCents;
    const estornadoDoPagamento =
      pagamentoId === undefined ? 0 : this.ctx.repositorios.estornos.somarPorPagamento(pagamentoId);
    const dosOutrosCents = Math.max(
      0,
      pagoBrutoCents - valorAnterior - (estornadoCents - estornadoDoPagamento)
    );
    const saldoCents = Math.max(0, mensalidade.valorCents - dosOutrosCents);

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
