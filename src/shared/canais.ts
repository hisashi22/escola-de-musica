/** Nomes de canais IPC. O renderer não deve construir essas strings manualmente. */

interface CanaisCrud {
  readonly LISTAR: string;
  readonly OBTER: string;
  readonly CRIAR: string;
  readonly ATUALIZAR: string;
  readonly EXCLUIR: string;
}

function canaisCrud(nome: string): CanaisCrud {
  return {
    LISTAR: `${nome}:listar`,
    OBTER: `${nome}:obter`,
    CRIAR: `${nome}:criar`,
    ATUALIZAR: `${nome}:atualizar`,
    EXCLUIR: `${nome}:excluir`
  };
}

export const CANAIS = {
  AUTH: {
    LOGIN: 'auth:login',
    LOGOUT: 'auth:logout',
    SESSAO: 'auth:sessao'
  },
  ALUNO: canaisCrud('aluno'),
  PROFESSOR: canaisCrud('professor'),
  INSTRUMENTO: canaisCrud('instrumento'),
  INSTRUMENTO_ESTUDO: canaisCrud('instrumentoEstudo'),
  TURMA: canaisCrud('turma'),
  MATRICULA: canaisCrud('matricula'),
  AULA: canaisCrud('aula'),
  MENSALIDADE: canaisCrud('mensalidade'),
  PAGAMENTO: canaisCrud('pagamento'),
  EMPRESTIMO: canaisCrud('emprestimo'),
  PRODUTO: canaisCrud('produto'),
  USUARIO: canaisCrud('usuario'),
  CEP: { CONSULTAR: 'cep:consultar' },
  COTACAO: { CONSULTAR: 'cotacao:consultar' },
  TRADUCAO: { TRADUZIR: 'traducao:traduzir' },
  AULA_STATUS: { ALTERAR: 'aula:alterarStatus' },
  MENSALIDADE_NEGOCIO: {
    CALCULAR_SALDO: 'mensalidade:calcularSaldo',
    LISTAR_ATRASADAS: 'mensalidade:listarAtrasadas',
    CANCELAR: 'mensalidade:cancelar'
  },
  PAGAMENTO_NEGOCIO: {
    ESTORNAR: 'pagamento:estornar'
  },
  EMPRESTIMO_NEGOCIO: {
    DEVOLVER: 'emprestimo:devolver',
    LISTAR_ABERTOS: 'emprestimo:listarAbertos'
  },
  PRODUTO_NEGOCIO: {
    RECALCULAR_PRECO: 'produto:recalcularPreco',
    APLICAR_COTACAO: 'produto:aplicarCotacao'
  },
  LEMBRETE: {
    PROCESSAR_AMANHA: 'lembrete:processarAmanha',
    LISTAR: 'lembrete:listar'
  }
} as const;

export const TODOS_OS_CANAIS: readonly string[] = [
  ...Object.values(CANAIS.AUTH),
  ...Object.values(CANAIS.ALUNO),
  ...Object.values(CANAIS.PROFESSOR),
  ...Object.values(CANAIS.INSTRUMENTO),
  ...Object.values(CANAIS.INSTRUMENTO_ESTUDO),
  ...Object.values(CANAIS.TURMA),
  ...Object.values(CANAIS.MATRICULA),
  ...Object.values(CANAIS.AULA),
  ...Object.values(CANAIS.MENSALIDADE),
  ...Object.values(CANAIS.PAGAMENTO),
  ...Object.values(CANAIS.EMPRESTIMO),
  ...Object.values(CANAIS.PRODUTO),
  ...Object.values(CANAIS.USUARIO),
  ...Object.values(CANAIS.CEP),
  ...Object.values(CANAIS.COTACAO),
  ...Object.values(CANAIS.TRADUCAO),
  ...Object.values(CANAIS.AULA_STATUS),
  ...Object.values(CANAIS.MENSALIDADE_NEGOCIO),
  ...Object.values(CANAIS.PAGAMENTO_NEGOCIO),
  ...Object.values(CANAIS.EMPRESTIMO_NEGOCIO),
  ...Object.values(CANAIS.PRODUTO_NEGOCIO),
  ...Object.values(CANAIS.LEMBRETE)
];
