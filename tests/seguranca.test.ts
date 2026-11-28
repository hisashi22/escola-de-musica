import { describe, expect, it } from 'vitest';
import { CANAIS } from '../src/shared/canais';
import type { AlunoDTO, AulaDTO, Perfil, Resposta, TurmaDTO, UsuarioDTO } from '../src/shared/tipos';
import type { RegistradorIpc } from '../src/main/ipc/registrarHandlers';
import { registrarHandlers } from '../src/main/ipc/registrarHandlers';
import { PermissoesService } from '../src/main/seguranca/permissoes';
import { GerenciadorSessoes } from '../src/main/seguranca/sessao';
import type { Servicos } from '../src/main/services';
import {
  codigoDe,
  criarAluno,
  criarAmbiente,
  criarInstrumento,
  criarProfessor,
  criarTurma,
  instrumentoEstudoId
} from './auxiliares';

const SENHA_FORTE = 'Musica2026!A';
type Ouvinte = (evento: unknown, entrada: unknown) => unknown;

interface Montagem {
  readonly servicos: Servicos;
  readonly sessoes: GerenciadorSessoes;
  readonly canais: Map<string, Ouvinte>;
  fechar(): void;
}

function montar(opcoes: { agoraMs?: () => number } = {}): Montagem {
  const { servicos, fechar } = criarAmbiente();
  const sessoes = new GerenciadorSessoes({
    autenticacao: servicos.autenticacao,
    usuarios: servicos.repositorios.usuarios,
    ...opcoes
  });
  const canais = new Map<string, Ouvinte>();
  const registrador: RegistradorIpc = {
    handle: (canal, ouvinte) => {
      canais.set(canal, ouvinte);
    }
  };
  registrarHandlers(servicos, sessoes, registrador);
  return { servicos, sessoes, canais, fechar };
}

function invocar<T>(
  canais: Map<string, Ouvinte>,
  canal: string,
  entrada: unknown,
  webContentsId = 1
): Resposta<T> {
  const ouvinte = canais.get(canal);
  if (!ouvinte) {
    throw new Error(`Canal não registrado: ${canal}`);
  }
  return ouvinte({ sender: { id: webContentsId } }, entrada) as Resposta<T>;
}

function codigoCanal(
  canais: Map<string, Ouvinte>,
  canal: string,
  entrada: unknown,
  webContentsId = 1
) {
  const resposta = invocar(canais, canal, entrada, webContentsId);
  return resposta.ok ? undefined : resposta.erro.codigo;
}

async function codigoCanalAsync(
  canais: Map<string, Ouvinte>,
  canal: string,
  entrada: unknown,
  webContentsId = 1
) {
  const pendente = invocar(canais, canal, entrada, webContentsId) as unknown as Promise<
    Resposta<unknown>
  >;
  const resposta = await pendente;
  return resposta.ok ? undefined : resposta.erro.codigo;
}

function criarUsuario(
  servicos: Servicos,
  perfil: Perfil,
  opcoes: { professorId?: number; email?: string; senha?: string } = {}
): number {
  return servicos.usuarios.criar({
    nome: `Usuario ${perfil}`,
    email: opcoes.email ?? `${perfil}@escola.test`,
    perfil,
    ativo: true,
    ...(opcoes.professorId === undefined ? {} : { professorId: opcoes.professorId }),
    senha: opcoes.senha ?? SENHA_FORTE
  }).id;
}

function entrar(canais: Map<string, Ouvinte>, email: string, id: number, senha = SENHA_FORTE) {
  return invocar<UsuarioDTO>(canais, CANAIS.AUTH.LOGIN, { email, senha }, id);
}

describe('autenticação e sessão', () => {
  it('faz login com bcrypt e guarda a sessão por webContents.id', () => {
    const { servicos, canais, fechar } = montar();
    try {
      criarUsuario(servicos, 'admin', { email: 'admin@escola.test' });

      const login = entrar(canais, 'admin@escola.test', 1);
      expect(login.ok).toBe(true);
      if (login.ok) {
        expect(login.dados.email).toBe('admin@escola.test');
        expect(Object.keys(login.dados)).not.toContain('senhaHash');
      }

      const sessaoPropria = invocar<UsuarioDTO | null>(canais, CANAIS.AUTH.SESSAO, undefined, 1);
      expect(sessaoPropria.ok && sessaoPropria.dados?.id).toBe(1);

      const sessaoAlheia = invocar<UsuarioDTO | null>(canais, CANAIS.AUTH.SESSAO, undefined, 2);
      expect(sessaoAlheia.ok && sessaoAlheia.dados).toBeNull();

      expect(codigoCanal(canais, CANAIS.ALUNO.LISTAR, undefined, 2)).toBe('NAO_AUTENTICADO');
      expect(codigoCanal(canais, CANAIS.ALUNO.LISTAR, undefined, 1)).toBeUndefined();

      expect(codigoCanal(canais, CANAIS.AUTH.LOGOUT, undefined, 1)).toBeUndefined();
      expect(codigoCanal(canais, CANAIS.ALUNO.LISTAR, undefined, 1)).toBe('NAO_AUTENTICADO');
    } finally {
      fechar();
    }
  });

  it('não distingue e-mail inexistente de senha errada', () => {
    const { servicos, canais, fechar } = montar();
    try {
      criarUsuario(servicos, 'admin', { email: 'admin@escola.test' });

      const errada = entrar(canais, 'admin@escola.test', 1, 'SenhaErrada2026!');
      const inexistente = entrar(canais, 'ninguem@escola.test', 2);

      expect(errada.ok).toBe(false);
      expect(inexistente.ok).toBe(false);
      if (!errada.ok && !inexistente.ok) {
        expect(errada.erro.codigo).toBe('NAO_AUTENTICADO');
        expect(inexistente.erro.codigo).toBe('NAO_AUTENTICADO');
        expect(errada.erro.mensagem).toBe(inexistente.erro.mensagem);
      }
    } finally {
      fechar();
    }
  });

  it('rejeita senha fraca no cadastro, mas não revela a política no login', () => {
    const { servicos, canais, fechar } = montar();
    try {
      const base = {
        nome: 'Usuario',
        email: 'fraco@escola.test',
        perfil: 'admin' as const,
        ativo: true
      };
      expect(codigoDe(() => servicos.usuarios.criar({ ...base, senha: '123456' }))).toBe(
        'VALIDATION_ERROR'
      );
      expect(codigoDe(() => servicos.usuarios.criar({ ...base, senha: 'senha123456' }))).toBe(
        'VALIDATION_ERROR'
      );
      expect(codigoDe(() => servicos.usuarios.criar({ ...base, senha: 'semdigito' }))).toBe(
        'VALIDATION_ERROR'
      );

      expect(codigoCanal(canais, CANAIS.AUTH.LOGIN, { email: base.email, senha: 'x' })).toBe(
        'NAO_AUTENTICADO'
      );
    } finally {
      fechar();
    }
  });

  it('limita a 5 falhas por webContents em 15 minutos', () => {
    let agora = 1_700_000_000_000;
    const { servicos, canais, fechar } = montar({ agoraMs: () => agora });
    try {
      criarUsuario(servicos, 'admin', { email: 'admin@escola.test' });

      for (let tentativa = 0; tentativa < 5; tentativa += 1) {
        expect(
          codigoCanal(canais, CANAIS.AUTH.LOGIN, {
            email: 'admin@escola.test',
            senha: 'Errada2026!A'
          })
        ).toBe('NAO_AUTENTICADO');
      }

      expect(codigoCanal(canais, CANAIS.AUTH.LOGIN, {
        email: 'admin@escola.test',
        senha: SENHA_FORTE
      })).toBe('NAO_AUTORIZADO');

      // Outra janela/ipc não é afetada pelo bloqueio do primeiro.
      expect(
        entrar(canais, 'admin@escola.test', 9).ok
      ).toBe(true);

      agora += 16 * 60 * 1000;
      expect(entrar(canais, 'admin@escola.test', 7).ok).toBe(true);
    } finally {
      fechar();
    }
  });

  it('derruba a sessão quando o usuário é desativado', () => {
    const { servicos, canais, fechar } = montar();
    try {
      const id = criarUsuario(servicos, 'admin', { email: 'admin@escola.test' });
      expect(entrar(canais, 'admin@escola.test', 1).ok).toBe(true);

      servicos.repositorios.usuarios.atualizar(id, { ativo: 0 });

      const sessao = invocar<UsuarioDTO | null>(canais, CANAIS.AUTH.SESSAO, undefined, 1);
      expect(sessao.ok && sessao.dados).toBeNull();
      expect(codigoCanal(canais, CANAIS.ALUNO.LISTAR, undefined, 1)).toBe('NAO_AUTENTICADO');
    } finally {
      fechar();
    }
  });
});

describe('matriz RBAC nos handlers', () => {
  it('admin acessa todos os recursos', async () => {
    const { servicos, canais, fechar } = montar();
    try {
      criarUsuario(servicos, 'admin', { email: 'admin@escola.test' });
      entrar(canais, 'admin@escola.test', 1);

      expect(codigoCanal(canais, CANAIS.USUARIO.LISTAR, undefined)).toBeUndefined();
      expect(codigoCanal(canais, CANAIS.MENSALIDADE.LISTAR, undefined)).toBeUndefined();
      expect(
        codigoCanal(canais, CANAIS.ALUNO.CRIAR, {
          nome: 'Aluno Admin',
          cep: '01001000',
          logradouro: 'Rua A',
          numero: '1',
          bairro: 'Sé',
          cidade: 'São Paulo',
          uf: 'SP'
        })
      ).toBeUndefined();
      // Passou no RBAC e no escopo; sem aulas de amanhã o agendador só devolve o resumo.
      expect(
        await codigoCanalAsync(canais, CANAIS.LEMBRETE.PROCESSAR_AMANHA, undefined)
      ).toBeUndefined();
    } finally {
      fechar();
    }
  });

  it('professor não acessa usuários, exclusões nem financeiro', () => {
    const { servicos, canais, fechar } = montar();
    try {
      const professorId = criarProfessor(servicos);
      criarUsuario(servicos, 'professor', { professorId, email: 'prof@escola.test' });
      entrar(canais, 'prof@escola.test', 3);

      expect(codigoCanal(canais, CANAIS.USUARIO.LISTAR, undefined, 3)).toBe('NAO_AUTORIZADO');
      expect(codigoCanal(canais, CANAIS.PROFESSOR.LISTAR, undefined, 3)).toBe('NAO_AUTORIZADO');
      expect(codigoCanal(canais, CANAIS.MENSALIDADE.LISTAR, undefined, 3)).toBe('NAO_AUTORIZADO');
      expect(codigoCanal(canais, CANAIS.TURMA.CRIAR, {}, 3)).toBe('NAO_AUTORIZADO');
      expect(codigoCanal(canais, CANAIS.ALUNO.EXCLUIR, 1, 3)).toBe('NAO_AUTORIZADO');
      expect(
        codigoCanal(canais, CANAIS.EMPRESTIMO_NEGOCIO.LISTAR_ABERTOS, undefined, 3)
      ).toBeUndefined();

      const turmaId = criarTurma(servicos, professorId);
      const aula = servicos.aulas.criar({ turmaId, data: '2026-11-29', horario: '10:00' });
      expect(
        codigoCanal(canais, CANAIS.AULA_STATUS.ALTERAR, { id: aula.id, status: 'realizada' }, 3)
      ).toBeUndefined();
    } finally {
      fechar();
    }
  });

  it('recepcionista faz cadastros/financeiro, mas não exclui nem mexe em usuários', async () => {
    const { servicos, canais, fechar } = montar();
    try {
      criarUsuario(servicos, 'recepcionista', { email: 'recepcao@escola.test' });
      entrar(canais, 'recepcao@escola.test', 4);

      expect(codigoCanal(canais, CANAIS.MENSALIDADE.LISTAR, undefined, 4)).toBeUndefined();
      expect(codigoCanal(canais, CANAIS.ALUNO.EXCLUIR, 1, 4)).toBe('NAO_AUTORIZADO');
      expect(codigoCanal(canais, CANAIS.TURMA.EXCLUIR, 1, 4)).toBe('NAO_AUTORIZADO');
      expect(codigoCanal(canais, CANAIS.PAGAMENTO.EXCLUIR, 1, 4)).toBe('NAO_AUTORIZADO');
      expect(codigoCanal(canais, CANAIS.USUARIO.LISTAR, undefined, 4)).toBe('NAO_AUTORIZADO');
      expect(codigoCanal(canais, CANAIS.LEMBRETE.LISTAR, undefined, 4)).toBeUndefined();
      expect(
        await codigoCanalAsync(canais, CANAIS.LEMBRETE.PROCESSAR_AMANHA, undefined, 4)
      ).toBe('NAO_AUTORIZADO');
    } finally {
      fechar();
    }
  });

  it('matriz cobre explicitamente todos os perfis', () => {
    const permissoes = new PermissoesService();
    const usuario = (perfil: Perfil) =>
      ({ perfil, ativo: true, id: 1, nome: 'Teste', email: 'teste@escola.test', criadoEm: '' }) as const;

    expect(permissoes.pode(usuario('admin'), 'excluir', 'usuario')).toBe(true);
    expect(permissoes.pode(usuario('professor'), 'editar', 'aula')).toBe(true);
    expect(permissoes.pode(usuario('professor'), 'excluir', 'aluno')).toBe(false);
    expect(permissoes.pode(usuario('recepcionista'), 'criar', 'mensalidade')).toBe(true);
    expect(permissoes.pode(usuario('recepcionista'), 'excluir', 'produto')).toBe(false);
    expect(permissoes.pode(usuario('professor'), 'processar', 'lembrete')).toBe(false);
    expect(permissoes.pode({ ...usuario('admin'), ativo: false }, 'listar', 'aluno')).toBe(false);
  });
});

describe('escopo do professor', () => {
  function montarComDoisProfessores() {
    const montagem = montar();
    const { servicos } = montagem;
    const profA = criarProfessor(servicos, 'Prof A');
    const profB = criarProfessor(servicos, 'Prof B');
    const turmaA = criarTurma(servicos, profA, 3);
    const turmaB = criarTurma(servicos, profB, 3);
    const alunoA = criarAluno(servicos, 'Aluno A');
    const alunoB = criarAluno(servicos, 'Aluno B');
    const estudo = instrumentoEstudoId(servicos);
    const dataMatricula = '2026-11-28';

    servicos.matriculas.criar({ alunoId: alunoA, turmaId: turmaA, instrumentoEstudoId: estudo, dataMatricula });
    servicos.matriculas.criar({ alunoId: alunoB, turmaId: turmaB, instrumentoEstudoId: estudo, dataMatricula });
    const aulaA = servicos.aulas.criar({ turmaId: turmaA, data: '2026-11-29', horario: '10:00' });
    const aulaB = servicos.aulas.criar({ turmaId: turmaB, data: '2026-11-29', horario: '11:00' });

    return { ...montagem, profA, profB, turmaA, turmaB, alunoA, alunoB, estudo, aulaA, aulaB };
  }

  it('vê e altera somente registros das próprias turmas', () => {
    const c = montarComDoisProfessores();
    try {
      criarUsuario(c.servicos, 'professor', { professorId: c.profA, email: 'profA@escola.test' });
      entrar(c.canais, 'profA@escola.test', 5);

      const alunos = invocar<AlunoDTO[]>(c.canais, CANAIS.ALUNO.LISTAR, undefined, 5);
      expect(alunos.ok && alunos.dados.map((aluno) => aluno.id)).toEqual([c.alunoA]);

      const turmas = invocar<TurmaDTO[]>(c.canais, CANAIS.TURMA.LISTAR, undefined, 5);
      expect(turmas.ok && turmas.dados.map((turma) => turma.id)).toEqual([c.turmaA]);

      const aulas = invocar<AulaDTO[]>(c.canais, CANAIS.AULA.LISTAR, undefined, 5);
      expect(aulas.ok && aulas.dados.map((aula) => aula.id)).toEqual([c.aulaA.id]);

      expect(codigoCanal(c.canais, CANAIS.TURMA.OBTER, c.turmaB, 5)).toBe('NAO_AUTORIZADO');
      expect(codigoCanal(c.canais, CANAIS.TURMA.OBTER, c.turmaA, 5)).toBeUndefined();
      expect(codigoCanal(c.canais, CANAIS.ALUNO.OBTER, c.alunoB, 5)).toBe('NAO_AUTORIZADO');
      expect(
        codigoCanal(c.canais, CANAIS.MATRICULA.CRIAR, {
          alunoId: c.alunoA,
          turmaId: c.turmaB,
          instrumentoEstudoId: c.estudo,
          dataMatricula: '2026-11-30'
        }, 5)
      ).toBe('NAO_AUTORIZADO');
      expect(
        codigoCanal(c.canais, CANAIS.MATRICULA.CRIAR, {
          alunoId: c.alunoA,
          turmaId: c.turmaA,
          instrumentoEstudoId: c.estudo,
          dataMatricula: '2026-11-30'
        }, 5)
      ).toBe('CONFLITO'); // escopo passou; a regra de duplicata barrou
    } finally {
      c.fechar();
    }
  });

  it('filtra empréstimos pelos próprios alunos', () => {
    const c = montarComDoisProfessores();
    try {
      criarUsuario(c.servicos, 'professor', { professorId: c.profA, email: 'profA@escola.test' });
      entrar(c.canais, 'profA@escola.test', 5);

      const instrumentoA = criarInstrumento(c.servicos, 'Violão A');
      const instrumentoB = criarInstrumento(c.servicos, 'Violão B');
      const emprestimoA = c.servicos.emprestimos.criar({
        instrumentoId: instrumentoA,
        alunoId: c.alunoA,
        dataSaida: '2026-11-28'
      });
      c.servicos.emprestimos.criar({
        instrumentoId: instrumentoB,
        alunoId: c.alunoB,
        dataSaida: '2026-11-28'
      });

      const abertos = invocar<Array<{ id: number }>>(
        c.canais,
        CANAIS.EMPRESTIMO_NEGOCIO.LISTAR_ABERTOS,
        undefined,
        5
      );
      expect(abertos.ok && abertos.dados.map((item) => item.id)).toEqual([emprestimoA.id]);
    } finally {
      c.fechar();
    }
  });
});

describe('consentimento para lembretes', () => {
  it('só considera alunos com opt-in, chat e consentimento registrado', () => {
    const { servicos, fechar } = criarAmbiente();
    try {
      criarAluno(servicos, 'Sem opt-in');
      criarAluno(servicos, 'Com opt-in', true);

      expect(servicos.alunos.listarElegiveisLembrete()).toHaveLength(1);

      const aluno = servicos.alunos.listar().find((item) => item.nome === 'Com opt-in');
      expect(aluno?.consentimentoEm).toBeDefined();

      if (aluno) {
        const revogado = servicos.alunos.atualizar({ id: aluno.id, optInLembrete: false });
        expect(revogado.telegramChatId).toBeUndefined();
        expect(revogado.consentimentoEm).toBeUndefined();
      }
      expect(servicos.alunos.listarElegiveisLembrete()).toHaveLength(0);

      expect(
        codigoDe(() =>
          servicos.alunos.criar({
            nome: 'Sem chat',
            cep: '01001000',
            logradouro: 'Rua A',
            numero: '1',
            bairro: 'Sé',
            cidade: 'São Paulo',
            uf: 'SP',
            optInLembrete: true
          })
        )
      ).toBe('VALIDATION_ERROR');
    } finally {
      fechar();
    }
  });
});
