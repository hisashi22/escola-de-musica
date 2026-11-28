import { hashSync } from 'bcryptjs';
import {
  atualizarEmprestimoSchema,
  atualizarProdutoSchema,
  atualizarUsuarioSchema,
  criarEmprestimoSchema,
  criarProdutoSchema,
  criarUsuarioSchema,
  devolverEmprestimoSchema,
  recalcularPrecoSchema
} from '../../shared/schemas';
import type {
  AtualizarEmprestimoInput,
  AtualizarProdutoInput,
  AtualizarUsuarioInput,
  CriarEmprestimoInput,
  CriarProdutoInput,
  CriarUsuarioInput,
  EmprestimoDTO,
  ProdutoDTO,
  UsuarioDTO
} from '../../shared/tipos';
import { erroConflito, erroValidacao } from '../erros';
import type { ContextoServicos } from './contexto';
import { ServicoCrud } from './ServicoCrud';

export class ServicoEmprestimos extends ServicoCrud<
  EmprestimoDTO,
  CriarEmprestimoInput,
  AtualizarEmprestimoInput
> {
  protected readonly repositorio;
  protected readonly entidade = 'Empréstimo';
  protected readonly mapa = {
    instrumentoId: 'instrumento_id',
    alunoId: 'aluno_id',
    responsavelUsuarioId: 'responsavel_usuario_id',
    dataSaida: 'data_saida',
    observacao: 'observacao'
  } as const;

  constructor(private readonly ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.emprestimos;
  }

  criar(entrada: unknown): EmprestimoDTO {
    return this.repositorio.transacionar(() => {
      const criado = super.criar(entrada);
      this.ctx.repositorios.instrumentos.definirDisponibilidade(criado.instrumentoId, false);
      return this.obter(criado.id);
    });
  }

  protected validarCriar(entrada: unknown): CriarEmprestimoInput {
    const dados = criarEmprestimoSchema.parse(entrada);

    const instrumento = this.ctx.repositorios.instrumentos.obter(dados.instrumentoId);
    if (!instrumento || !instrumento.ativo) {
      throw erroValidacao('Instrumento inexistente ou inativo.');
    }
    if (!instrumento.disponivel) {
      throw erroConflito('Este instrumento já está emprestado.');
    }

    const aluno = this.ctx.repositorios.alunos.obter(dados.alunoId);
    if (!aluno || !aluno.ativo) {
      throw erroValidacao('Aluno inexistente ou inativo.');
    }

    if (dados.responsavelUsuarioId !== undefined) {
      const usuario = this.ctx.repositorios.usuarios.obter(dados.responsavelUsuarioId);
      if (!usuario || !usuario.ativo) {
        throw erroValidacao('Usuário responsável inexistente ou inativo.');
      }
    }

    return dados;
  }

  protected validarAtualizar(entrada: unknown): { id: number; dados: AtualizarEmprestimoInput } {
    const { id, ...dados } = atualizarEmprestimoSchema.parse(entrada);
    return { id, dados };
  }

  listarAbertos(): EmprestimoDTO[] {
    return this.repositorio.listarAbertos();
  }

  devolver(entrada: unknown): EmprestimoDTO {
    const { id, dataDevolucao } = devolverEmprestimoSchema.parse(entrada);

    return this.repositorio.transacionar(() => {
      const emprestimo = this.obter(id);
      if (emprestimo.dataDevolucao) {
        throw erroConflito('Este empréstimo já foi devolvido.');
      }

      const data = dataDevolucao ?? this.ctx.relogio.hoje();
      if (data < emprestimo.dataSaida) {
        throw erroValidacao('A devolução não pode ser anterior à saída.');
      }

      this.repositorio.atualizar(id, { data_devolucao: data });
      this.ctx.repositorios.instrumentos.definirDisponibilidade(emprestimo.instrumentoId, true);
      return this.obter(id);
    });
  }

  excluir(id: unknown): { id: number } {
    return this.repositorio.transacionar(() => {
      const emprestimo = this.obter(id);
      if (!emprestimo.dataDevolucao) {
        this.ctx.repositorios.instrumentos.definirDisponibilidade(emprestimo.instrumentoId, true);
      }
      return super.excluir(id);
    });
  }
}

/** Arredondamento em um único ponto: centavos = USD cents × micros × margem. */
export function calcularPrecoBrlCents(
  precoUsdCents: number,
  cotacaoMicros: number,
  margemBps: number
): number {
  return Math.round(
    (precoUsdCents * cotacaoMicros * (10_000 + margemBps)) / (1_000_000 * 10_000)
  );
}

export class ServicoProdutos extends ServicoCrud<
  ProdutoDTO,
  CriarProdutoInput,
  AtualizarProdutoInput
> {
  protected readonly repositorio;
  protected readonly entidade = 'Produto';
  protected readonly campoAtivo = 'ativo';
  protected readonly colunaAtiva = 'ativo';
  protected readonly mapa = {
    nome: 'nome',
    precoUsdCents: 'preco_usd_cents',
    margemBps: 'margem_bps',
    estoque: 'estoque'
  } as const;

  constructor(private readonly ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.produtos;
  }

  protected validarCriar(entrada: unknown): CriarProdutoInput {
    return criarProdutoSchema.parse(entrada);
  }

  protected validarAtualizar(entrada: unknown): { id: number; dados: AtualizarProdutoInput } {
    const { id, ...dados } = atualizarProdutoSchema.parse(entrada);
    return { id, dados };
  }

  recalcularPreco(entrada: unknown): ProdutoDTO {
    const { id, novaCotacaoMicros, justificativa } = recalcularPrecoSchema.parse(entrada);
    const produto = this.obter(id);

    if (produto.precoUsdCents === undefined) {
      throw erroValidacao('Produto não possui preço em USD.');
    }
    if (novaCotacaoMicros !== undefined && justificativa === undefined) {
      throw erroValidacao('Cotação manual exige justificativa.');
    }

    const cotacao = novaCotacaoMicros ?? produto.cotacaoUsdBrlMicros;
    if (cotacao === undefined) {
      throw erroValidacao('Cotação indisponível. Consulte a cotação antes de recalcular.');
    }

    const precoBrlCents = calcularPrecoBrlCents(
      produto.precoUsdCents,
      cotacao,
      produto.margemBps
    );

    this.repositorio.atualizar(id, {
      cotacao_usd_brl_micros: cotacao,
      cotacao_fonte: novaCotacaoMicros === undefined ? produto.cotacaoFonte : 'manual',
      cotacao_data: novaCotacaoMicros === undefined ? produto.cotacaoData : this.ctx.relogio.hoje(),
      justificativa_ajuste: justificativa ?? produto.justificativaAjuste,
      preco_brl_cents: precoBrlCents
    });

    return this.obter(id);
  }
}

export class ServicoUsuarios extends ServicoCrud<
  UsuarioDTO,
  CriarUsuarioInput,
  AtualizarUsuarioInput
> {
  protected readonly repositorio;
  protected readonly entidade = 'Usuário';
  protected readonly campoAtivo = 'ativo';
  protected readonly colunaAtiva = 'ativo';
  protected readonly camposIgnorados = ['senha'] as const;
  protected readonly mapa = {
    professorId: 'professor_id',
    nome: 'nome',
    email: 'email',
    perfil: 'perfil',
    ativo: 'ativo'
  } as const;

  constructor(private readonly ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.usuarios;
  }

  protected validarCriar(entrada: unknown): CriarUsuarioInput {
    const dados = criarUsuarioSchema.parse(entrada);
    this.validarProfessor(dados.professorId);
    return dados;
  }

  protected validarAtualizar(entrada: unknown): { id: number; dados: AtualizarUsuarioInput } {
    const { id, ...dados } = atualizarUsuarioSchema.parse(entrada);
    return { id, dados };
  }

  protected dadosAdicionaisCriar(dados: CriarUsuarioInput): Record<string, unknown> {
    return { senha_hash: hashSync(dados.senha, this.ctx.bcryptRounds) };
  }

  protected dadosAdicionaisAtualizar(
    _id: number,
    dados: AtualizarUsuarioInput
  ): Record<string, unknown> {
    if (dados.professorId !== undefined) {
      this.validarProfessor(dados.professorId);
    }
    return dados.senha === undefined
      ? {}
      : { senha_hash: hashSync(dados.senha, this.ctx.bcryptRounds) };
  }

  private validarProfessor(professorId: number | undefined): void {
    if (professorId === undefined) {
      return;
    }
    const professor = this.ctx.repositorios.professores.obter(professorId);
    if (!professor || !professor.ativo) {
      throw erroValidacao('Professor inexistente ou inativo.');
    }
  }
}
