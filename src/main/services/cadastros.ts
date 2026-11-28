import {
  atualizarAlunoSchema,
  atualizarInstrumentoEstudoSchema,
  atualizarInstrumentoSchema,
  atualizarProfessorSchema,
  criarAlunoSchema,
  criarInstrumentoEstudoSchema,
  criarInstrumentoSchema,
  criarProfessorSchema
} from '../../shared/schemas';
import type {
  AlunoDTO,
  AtualizarAlunoInput,
  AtualizarInstrumentoEstudoInput,
  AtualizarInstrumentoInput,
  AtualizarProfessorInput,
  CriarAlunoInput,
  CriarInstrumentoEstudoInput,
  CriarInstrumentoInput,
  CriarProfessorInput,
  InstrumentoDTO,
  InstrumentoEstudoDTO,
  ProfessorDTO
} from '../../shared/tipos';
import { erroValidacao } from '../erros';
import type { DadosGravacao } from '../repositorios/RepositorioBase';
import type { ContextoServicos } from './contexto';
import { ServicoCrud } from './ServicoCrud';

export class ServicoAlunos extends ServicoCrud<AlunoDTO, CriarAlunoInput, AtualizarAlunoInput> {
  protected readonly repositorio;
  protected readonly entidade = 'Aluno';
  protected readonly campoAtivo = 'ativo';
  protected readonly colunaAtiva = 'ativo';
  protected readonly mapa = {
    nome: 'nome',
    email: 'email',
    telefone: 'telefone',
    cep: 'cep',
    logradouro: 'logradouro',
    numero: 'numero',
    complemento: 'complemento',
    bairro: 'bairro',
    cidade: 'cidade',
    uf: 'uf',
    optInLembrete: 'opt_in_lembrete',
    telegramChatId: 'telegram_chat_id'
  } as const;

  constructor(private readonly ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.alunos;
  }

  protected validarCriar(entrada: unknown): CriarAlunoInput {
    const dados = criarAlunoSchema.parse(entrada);
    if (dados.optInLembrete && !dados.telegramChatId) {
      throw erroValidacao('Informe o chat do Telegram para ativar lembretes.');
    }
    return dados;
  }

  protected validarAtualizar(entrada: unknown): { id: number; dados: AtualizarAlunoInput } {
    const { id, ...dados } = atualizarAlunoSchema.parse(entrada);
    return { id, dados };
  }

  protected dadosAdicionaisCriar(dados: CriarAlunoInput): DadosGravacao {
    return dados.optInLembrete ? { consentimento_em: this.ctx.relogio.agoraIso() } : {};
  }

  protected dadosAdicionaisAtualizar(id: number, dados: AtualizarAlunoInput): DadosGravacao {
    const alteracoes: DadosGravacao = {};

    if (dados.optInLembrete === true) {
      const atual = this.obter(id);
      const chat = dados.telegramChatId ?? atual.telegramChatId;
      if (!chat) {
        throw erroValidacao('Informe o chat do Telegram para ativar lembretes.');
      }
      alteracoes['consentimento_em'] = this.ctx.relogio.agoraIso();
    }

    // Revogação do consentimento também remove o identificador do chat (LGPD).
    if (dados.optInLembrete === false) {
      alteracoes['telegram_chat_id'] = null;
      alteracoes['consentimento_em'] = null;
    }

    return alteracoes;
  }

  /** Base do agendador da etapa 5: consentimento válido é condição necessária. */
  listarElegiveisLembrete(): AlunoDTO[] {
    return this.listar().filter(
      (aluno) =>
        aluno.ativo &&
        aluno.optInLembrete &&
        aluno.telegramChatId !== undefined &&
        aluno.consentimentoEm !== undefined
    );
  }
}

export class ServicoProfessores extends ServicoCrud<
  ProfessorDTO,
  CriarProfessorInput,
  AtualizarProfessorInput
> {
  protected readonly repositorio;
  protected readonly entidade = 'Professor';
  protected readonly campoAtivo = 'ativo';
  protected readonly colunaAtiva = 'ativo';
  protected readonly mapa = {
    nome: 'nome',
    email: 'email',
    telefone: 'telefone',
    especialidade: 'especialidade'
  } as const;

  constructor(ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.professores;
  }

  protected validarCriar(entrada: unknown): CriarProfessorInput {
    return criarProfessorSchema.parse(entrada);
  }

  protected validarAtualizar(entrada: unknown): { id: number; dados: AtualizarProfessorInput } {
    const { id, ...dados } = atualizarProfessorSchema.parse(entrada);
    return { id, dados };
  }
}

export class ServicoInstrumentos extends ServicoCrud<
  InstrumentoDTO,
  CriarInstrumentoInput,
  AtualizarInstrumentoInput
> {
  protected readonly repositorio;
  protected readonly entidade = 'Instrumento';
  protected readonly campoAtivo = 'ativo';
  protected readonly colunaAtiva = 'ativo';
  protected readonly mapa = {
    nome: 'nome',
    categoria: 'categoria',
    numeroSerie: 'numero_serie',
    estado: 'estado',
    disponivel: 'disponivel'
  } as const;

  constructor(ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.instrumentos;
  }

  protected validarCriar(entrada: unknown): CriarInstrumentoInput {
    return criarInstrumentoSchema.parse(entrada);
  }

  protected validarAtualizar(entrada: unknown): { id: number; dados: AtualizarInstrumentoInput } {
    const { id, ...dados } = atualizarInstrumentoSchema.parse(entrada);
    return { id, dados };
  }
}

export class ServicoInstrumentosEstudo extends ServicoCrud<
  InstrumentoEstudoDTO,
  CriarInstrumentoEstudoInput,
  AtualizarInstrumentoEstudoInput
> {
  protected readonly repositorio;
  protected readonly entidade = 'Instrumento de estudo';
  protected readonly mapa = { nome: 'nome', descricao: 'descricao' } as const;

  constructor(ctx: ContextoServicos) {
    super();
    this.repositorio = ctx.repositorios.instrumentosEstudo;
  }

  protected validarCriar(entrada: unknown): CriarInstrumentoEstudoInput {
    return criarInstrumentoEstudoSchema.parse(entrada);
  }

  protected validarAtualizar(entrada: unknown): {
    id: number;
    dados: AtualizarInstrumentoEstudoInput;
  } {
    const { id, ...dados } = atualizarInstrumentoEstudoSchema.parse(entrada);
    return { id, dados };
  }
}
