import type { UsuarioDTO } from '../../shared/tipos';
import { ErroDeDominio } from '../erros';
import type { Repositorios } from '../repositorios';
import type { Acao, Recurso } from './permissoes';

interface EscopoRecurso {
  /** Ids de registro que o professor pode ver/alterar. */
  readonly registroIds: ReadonlySet<number>;
  /** Ids de turma nas quais o professor pode criar registros vinculados. */
  readonly turmaIds: ReadonlySet<number>;
}

/**
 * Escopo de professor derivado dos vínculos reais (turma → matrícula).
 * Feito em memória porque o banco é local; nenhuma SQL é montada com input do usuário.
 */
export class EscopoService {
  constructor(private readonly repositorios: Repositorios) {}

  verificar(usuario: UsuarioDTO, recurso: Recurso, entrada: unknown, acao: Acao): void {
    const escopo = this.idsPermitidos(usuario, recurso);
    if (!escopo) {
      return;
    }

    const alvo = this.idsAlvo(recurso, entrada, acao);

    // Professor pode cadastrar aluno; o vínculo com a turma vem na matrícula.
    if (alvo === undefined) {
      return;
    }
    if (alvo.length === 0) {
      throw this.negado();
    }

    const permitidos = acao === 'criar' && recurso !== 'aluno' ? escopo.turmaIds : escopo.registroIds;
    if (!alvo.every((id) => permitidos.has(id))) {
      throw this.negado();
    }
  }

  filtrar<T>(usuario: UsuarioDTO, recurso: Recurso, resultado: T): T {
    const escopo = this.idsPermitidos(usuario, recurso);
    if (!escopo || !Array.isArray(resultado)) {
      return resultado;
    }

    return resultado.filter((item: unknown) => {
      if (typeof item !== 'object' || item === null || !('id' in item)) {
        return false;
      }
      const id: unknown = (item as { id: unknown }).id;
      return typeof id === 'number' && escopo.registroIds.has(id);
    }) as T;
  }

  private idsPermitidos(usuario: UsuarioDTO, recurso: Recurso): EscopoRecurso | undefined {
    if (usuario.perfil !== 'professor') {
      return undefined;
    }
    if (usuario.professorId === undefined) {
      return { registroIds: new Set(), turmaIds: new Set() };
    }

    const { repositorios } = this;
    const turmaIds = new Set(
      repositorios.turmas
        .listar()
        .filter((turma) => turma.professorId === usuario.professorId)
        .map((turma) => turma.id)
    );
    const matriculas = repositorios.matriculas.listar().filter((matricula) => matricula.ativa);
    const alunoIds = new Set(
      matriculas
        .filter((matricula) => turmaIds.has(matricula.turmaId))
        .map((matricula) => matricula.alunoId)
    );

    switch (recurso) {
      case 'turma':
        return { registroIds: turmaIds, turmaIds };
      case 'aluno':
        return { registroIds: alunoIds, turmaIds };
      case 'matricula':
        return {
          registroIds: new Set(
            matriculas.filter((matricula) => turmaIds.has(matricula.turmaId)).map((m) => m.id)
          ),
          turmaIds
        };
      case 'aula':
        return {
          registroIds: new Set(
            repositorios.aulas
              .listar()
              .filter((aula) => turmaIds.has(aula.turmaId))
              .map((aula) => aula.id)
          ),
          turmaIds
        };
      case 'emprestimo':
        return {
          registroIds: new Set(
            repositorios.emprestimos
              .listar()
              .filter((emprestimo) => alunoIds.has(emprestimo.alunoId))
              .map((emprestimo) => emprestimo.id)
          ),
          turmaIds: new Set()
        };
      default:
        return undefined;
    }
  }

  private idsAlvo(recurso: Recurso, entrada: unknown, acao: Acao): number[] | undefined {
    const objeto =
      typeof entrada === 'object' && entrada !== null && !Array.isArray(entrada)
        ? (entrada as Record<string, unknown>)
        : undefined;

    if (acao === 'criar') {
      if (recurso === 'aluno') {
        return undefined;
      }
      const turmaId = objeto?.['turmaId'];
      return typeof turmaId === 'number' ? [turmaId] : [];
    }

    if (typeof entrada === 'number') {
      return [entrada];
    }
    const id = objeto?.['id'];
    return typeof id === 'number' ? [id] : [];
  }

  private negado(): ErroDeDominio {
    return new ErroDeDominio(
      'NAO_AUTORIZADO',
      'Este registro não pertence às suas turmas.'
    );
  }
}
