import type {
  AlunoDTO,
  InstrumentoDTO,
  InstrumentoEstudoDTO,
  ProfessorDTO
} from '../../shared/tipos';
import { RepositorioBase } from './RepositorioBase';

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
