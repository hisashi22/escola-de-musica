import {
  alterarStatusAulaSchema,
  atualizarAulaSchema,
  atualizarMatriculaSchema,
  atualizarTurmaSchema,
  criarAulaSchema,
  criarMatriculaSchema,
  criarTurmaSchema
} from '../../shared/schemas';
import type {
  AulaDTO,
  AtualizarAulaInput,
  AtualizarMatriculaInput,
  AtualizarTurmaInput,
  CriarAulaInput,
  CriarMatriculaInput,
  CriarTurmaInput,
  MatriculaDTO,
  StatusAula,
  TipoTurma,
  TurmaDTO
} from '../../shared/tipos';
import { erroConflito, erroValidacao } from '../erros';
import type { ContextoServicos } from './contexto';
import { ServicoCrud } from './ServicoCrud';

interface DadosTurma {
  professorId?: number;
  instrumentoEstudoSugeridoId?: number;
  tipo?: TipoTurma;
  capacidade?: number;
}

interface DadosMatricula {
  alunoId?: number;
  turmaId?: number;
  instrumentoEstudoId?: number;
}

const TRANSICOES_AULA: Readonly<Record<StatusAula, readonly StatusAula[]>> = {
  agendada: ['realizada', 'reposicao', 'cancelada'],
  reposicao: ['realizada', 'cancelada'],
  realizada: [],
  cancelada: []
};

export class ServicoTurmas extends ServicoCrud<TurmaDTO, CriarTurmaInput, AtualizarTurmaInput> {
  protected readonly repositorio;
  protected readonly entidade = 'Turma';
  protected readonly campoAtivo = 'ativa';
  protected readonly colunaAtiva = 'ativa';
  protected readonly mapa = {
    nome: 'nome',
    professorId: 'professor_id',
    instrumentoEstudoSugeridoId: 'instrumento_estudo_sugerido_id',
    tipo: 'tipo',
    diaSemana: 'dia_semana',
    horario: 'horario',
    capacidade: 'capacidade'
  } as const;

  constructor(private readonly ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.turmas;
  }

  protected validarCriar(entrada: unknown): CriarTurmaInput {
    const dados = criarTurmaSchema.parse(entrada);
    this.validarRegras(dados);
    return dados;
  }

  protected validarAtualizar(entrada: unknown): { id: number; dados: AtualizarTurmaInput } {
    const { id, ...dados } = atualizarTurmaSchema.parse(entrada);
    return { id, dados };
  }

  protected dadosAdicionaisAtualizar(id: number, dados: AtualizarTurmaInput): Record<string, never> {
    this.validarRegras(dados, id);
    return {};
  }

  excluir(id: unknown): { id: number } {
    const idValidado = this.validarId(id);
    if (this.ctx.repositorios.matriculas.contarAtivasPorTurma(idValidado) > 0) {
      throw erroConflito('Desative as matrículas antes de desativar a turma.');
    }
    return super.excluir(idValidado);
  }

  private validarRegras(dados: DadosTurma, turmaId?: number): void {
    const { repositorios } = this.ctx;

    if (dados.professorId !== undefined) {
      const professor = repositorios.professores.obter(dados.professorId);
      if (!professor || !professor.ativo) {
        throw erroValidacao('Professor inexistente ou inativo.');
      }
    }

    if (
      dados.instrumentoEstudoSugeridoId !== undefined &&
      !repositorios.instrumentosEstudo.existe(dados.instrumentoEstudoSugeridoId)
    ) {
      throw erroValidacao('Instrumento de estudo sugerido inexistente.');
    }

    const atual = turmaId === undefined ? undefined : this.obter(turmaId);
    const tipo = dados.tipo ?? atual?.tipo;
    const capacidade = dados.capacidade ?? atual?.capacidade;

    if (tipo === 'individual' && capacidade !== 1) {
      throw erroValidacao('Turma individual deve ter capacidade igual a 1.');
    }

    if (turmaId !== undefined && capacidade !== undefined) {
      const ocupadas = repositorios.matriculas.contarAtivasPorTurma(turmaId);
      if (capacidade < ocupadas) {
        throw erroConflito(`A turma já possui ${ocupadas} matrícula(s) ativa(s).`);
      }
    }
  }
}

export class ServicoMatriculas extends ServicoCrud<
  MatriculaDTO,
  CriarMatriculaInput,
  AtualizarMatriculaInput
> {
  protected readonly repositorio;
  protected readonly entidade = 'Matrícula';
  protected readonly campoAtivo = 'ativa';
  protected readonly colunaAtiva = 'ativa';
  protected readonly mapa = {
    alunoId: 'aluno_id',
    turmaId: 'turma_id',
    instrumentoEstudoId: 'instrumento_estudo_id',
    dataMatricula: 'data_matricula'
  } as const;

  constructor(private readonly ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.matriculas;
  }

  criar(entrada: unknown): MatriculaDTO {
    return this.repositorio.transacionar(() => super.criar(entrada));
  }

  protected validarCriar(entrada: unknown): CriarMatriculaInput {
    const dados = criarMatriculaSchema.parse(entrada);
    this.validarRegras(dados);
    return dados;
  }

  protected validarAtualizar(entrada: unknown): { id: number; dados: AtualizarMatriculaInput } {
    const { id, ...dados } = atualizarMatriculaSchema.parse(entrada);
    return { id, dados };
  }

  protected dadosAdicionaisAtualizar(id: number, dados: AtualizarMatriculaInput): Record<string, never> {
    this.validarRegras(dados, id);
    return {};
  }

  private validarRegras(dados: DadosMatricula, matriculaId?: number): void {
    const { repositorios } = this.ctx;
    const atual = matriculaId === undefined ? undefined : this.obter(matriculaId);
    const alunoId = dados.alunoId ?? atual?.alunoId;
    const turmaId = dados.turmaId ?? atual?.turmaId;

    if (alunoId !== undefined) {
      const aluno = repositorios.alunos.obter(alunoId);
      if (!aluno || !aluno.ativo) {
        throw erroValidacao('Aluno inexistente ou inativo.');
      }
    }

    if (turmaId !== undefined) {
      const turma = repositorios.turmas.obter(turmaId);
      if (!turma || !turma.ativa) {
        throw erroValidacao('Turma inexistente ou inativa.');
      }
    }

    if (
      dados.instrumentoEstudoId !== undefined &&
      !repositorios.instrumentosEstudo.existe(dados.instrumentoEstudoId)
    ) {
      throw erroValidacao('Instrumento de estudo inexistente.');
    }

    if (alunoId !== undefined && turmaId !== undefined) {
      if (repositorios.matriculas.existeAlunoNaTurma(alunoId, turmaId, matriculaId)) {
        throw erroConflito('Este aluno já está matriculado nesta turma.');
      }

      const turma = repositorios.turmas.obter(turmaId);
      if (turma) {
        const jaContada = atual?.ativa && atual.turmaId === turmaId ? 1 : 0;
        const ocupadas = repositorios.matriculas.contarAtivasPorTurma(turmaId) - jaContada;
        if (ocupadas >= turma.capacidade) {
          throw erroConflito('Não há vagas disponíveis nesta turma.');
        }
      }
    }
  }
}

export class ServicoAulas extends ServicoCrud<AulaDTO, CriarAulaInput, AtualizarAulaInput> {
  protected readonly repositorio;
  protected readonly entidade = 'Aula';
  protected readonly mapa = {
    turmaId: 'turma_id',
    data: 'data',
    horario: 'horario',
    status: 'status'
  } as const;

  constructor(private readonly ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.aulas;
  }

  protected validarCriar(entrada: unknown): CriarAulaInput {
    const dados = criarAulaSchema.parse(entrada);
    this.validarTurma(dados.turmaId);
    return dados;
  }

  protected validarAtualizar(entrada: unknown): { id: number; dados: AtualizarAulaInput } {
    const { id, ...dados } = atualizarAulaSchema.parse(entrada);
    return { id, dados };
  }

  atualizar(entrada: unknown): AulaDTO {
    const { id, dados } = this.validarAtualizar(entrada);
    const atual = this.obter(id);

    if (dados.status !== undefined && dados.status !== atual.status) {
      this.validarTransicao(atual.status, dados.status);
    }
    if (dados.turmaId !== undefined) {
      this.validarTurma(dados.turmaId);
    }
    if (Object.keys(dados).length === 0) {
      throw erroValidacao('Nenhum campo informado para atualização.');
    }

    this.repositorio.atualizar(id, this.paraBanco(dados));
    return this.obter(id);
  }

  alterarStatus(entrada: unknown): AulaDTO {
    const { id, status } = alterarStatusAulaSchema.parse(entrada);
    const atual = this.obter(id);
    this.validarTransicao(atual.status, status);
    this.repositorio.atualizar(id, { status });
    return this.obter(id);
  }

  private validarTurma(turmaId: number): void {
    const turma = this.ctx.repositorios.turmas.obter(turmaId);
    if (!turma || !turma.ativa) {
      throw erroValidacao('Turma inexistente ou inativa.');
    }
  }

  private validarTransicao(atual: StatusAula, proximo: StatusAula): void {
    if (!TRANSICOES_AULA[atual].includes(proximo)) {
      throw erroConflito(`Transição de aula ${atual} para ${proximo} não é permitida.`);
    }
  }
}
