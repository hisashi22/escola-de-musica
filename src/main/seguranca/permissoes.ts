import type { Perfil, UsuarioDTO } from '../../shared/tipos';
import { ErroDeDominio } from '../erros';

export type Recurso =
  | 'aluno'
  | 'professor'
  | 'instrumento'
  | 'instrumentoEstudo'
  | 'turma'
  | 'matricula'
  | 'aula'
  | 'mensalidade'
  | 'pagamento'
  | 'emprestimo'
  | 'produto'
  | 'usuario'
  | 'cep'
  | 'cotacao'
  | 'traducao'
  | 'lembrete';

export type Acao =
  | 'listar'
  | 'obter'
  | 'criar'
  | 'editar'
  | 'excluir'
  | 'consultar'
  | 'traduzir'
  | 'processar'
  | 'cancelar'
  | 'estornar';

interface Regra {
  readonly recursos: readonly Recurso[];
  readonly acoes: readonly Acao[];
}

const TODOS_OS_RECURSOS: readonly Recurso[] = [
  'aluno',
  'professor',
  'instrumento',
  'instrumentoEstudo',
  'turma',
  'matricula',
  'aula',
  'mensalidade',
  'pagamento',
  'emprestimo',
  'produto',
  'usuario',
  'cep',
  'cotacao',
  'traducao',
  'lembrete'
];

const TODAS_AS_ACOES: readonly Acao[] = [
  'listar',
  'obter',
  'criar',
  'editar',
  'excluir',
  'consultar',
  'traduzir',
  'processar',
  'cancelar',
  'estornar'
];

/**
 * Matriz única do backend. A UI pode esconder botões, mas a decisão final
 * acontece aqui, antes de qualquer service tocar no banco.
 */
const MATRIZ: Readonly<Record<Perfil, readonly Regra[]>> = {
  admin: [{ recursos: TODOS_OS_RECURSOS, acoes: TODAS_AS_ACOES }],
  professor: [
    {
      recursos: ['aluno', 'turma', 'matricula', 'aula', 'instrumento', 'instrumentoEstudo'],
      acoes: ['listar', 'obter']
    },
    { recursos: ['aluno', 'matricula', 'aula'], acoes: ['criar', 'editar'] },
    { recursos: ['emprestimo'], acoes: ['listar', 'obter'] },
    { recursos: ['cep', 'cotacao'], acoes: ['consultar'] },
    { recursos: ['traducao'], acoes: ['traduzir'] }
  ],
  recepcionista: [
    {
      recursos: [
        'aluno',
        'professor',
        'instrumento',
        'instrumentoEstudo',
        'turma',
        'matricula',
        'aula',
        'mensalidade',
        'pagamento',
        'emprestimo',
        'produto'
      ],
      acoes: ['listar', 'obter', 'criar', 'editar']
    },
    { recursos: ['cep', 'cotacao'], acoes: ['consultar'] },
    { recursos: ['traducao'], acoes: ['traduzir'] },
    { recursos: ['lembrete'], acoes: ['listar'] },
    // Issue #8: cancelar mensalidade é permissão específica; estorno fica só no admin.
    { recursos: ['mensalidade'], acoes: ['cancelar'] }
  ]
};

export class PermissoesService {
  pode(usuario: UsuarioDTO, acao: Acao, recurso: Recurso): boolean {
    if (!usuario.ativo) {
      return false;
    }
    return MATRIZ[usuario.perfil].some(
      (regra) => regra.acoes.includes(acao) && regra.recursos.includes(recurso)
    );
  }

  exigir(usuario: UsuarioDTO, acao: Acao, recurso: Recurso): void {
    if (!this.pode(usuario, acao, recurso)) {
      throw new ErroDeDominio(
        'NAO_AUTORIZADO',
        `Perfil ${usuario.perfil} não pode executar ${acao} em ${recurso}.`
      );
    }
  }
}
