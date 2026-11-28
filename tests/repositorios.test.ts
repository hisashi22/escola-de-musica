import { describe, expect, it } from 'vitest';
import { abrirBanco } from '../src/main/db/conexao';
import { Migrador } from '../src/main/db/migrador';
import { Repositorios } from '../src/main/repositorios';

function criarRepositorios(): { repositorios: Repositorios; fechar: () => void } {
  const banco = abrirBanco(':memory:');
  new Migrador(banco).aplicar();
  return {
    repositorios: new Repositorios(banco),
    fechar: () => banco.close()
  };
}

function criarAluno(repositorios: Repositorios, nome = 'Aluno'): number {
  return repositorios.alunos.criar({
    nome,
    cep: '01001000',
    logradouro: 'Praça da Sé',
    numero: '10',
    bairro: 'Sé',
    cidade: 'São Paulo',
    uf: 'SP',
    opt_in_lembrete: true,
    ativo: true
  });
}

describe('repositórios', () => {
  it('faz CRUD e converte colunas booleanas para DTO', () => {
    const { repositorios, fechar } = criarRepositorios();
    try {
      const id = criarAluno(repositorios, 'Ana');
      const aluno = repositorios.alunos.obter(id);

      expect(aluno?.nome).toBe('Ana');
      expect(aluno?.optInLembrete).toBe(true);
      expect(aluno?.ativo).toBe(true);
      expect(aluno?.complemento).toBeUndefined();

      expect(repositorios.alunos.atualizar(id, { nome: 'Ana Maria' })).toBe(true);
      expect(repositorios.alunos.obter(id)?.nome).toBe('Ana Maria');

      expect(repositorios.alunos.excluir(id)).toBe(true);
      expect(repositorios.alunos.obter(id)).toBeUndefined();
    } finally {
      fechar();
    }
  });

  it('não expõe senha_hash ao listar usuários', () => {
    const { repositorios, fechar } = criarRepositorios();
    try {
      const id = repositorios.usuarios.criar({
        nome: 'Admin',
        email: 'admin@escola.test',
        senha_hash: 'hash-de-teste',
        perfil: 'admin',
        ativo: true
      });

      const usuario = repositorios.usuarios.obter(id);
      expect(usuario).toBeDefined();
      expect(Object.keys(usuario ?? {})).not.toContain('senhaHash');
      expect(Object.keys(usuario ?? {})).not.toContain('senha_hash');

      const credencial = repositorios.usuarios.obterPorEmailComHash('ADMIN@escola.test');
      expect(credencial?.senhaHash).toBe('hash-de-teste');
    } finally {
      fechar();
    }
  });

  it('parametriza valores e não interpreta SQL injetado', () => {
    const { repositorios, fechar } = criarRepositorios();
    try {
      const nome = "'); DROP TABLE alunos; --";
      const id = criarAluno(repositorios, nome);

      expect(repositorios.alunos.obter(id)?.nome).toBe(nome);
      expect(repositorios.alunos.listar().length).toBe(1);
    } finally {
      fechar();
    }
  });

  it('soma pagamentos parciais da mensalidade', () => {
    const { repositorios, fechar } = criarRepositorios();
    try {
      const alunoId = criarAluno(repositorios);
      const mensalidadeId = repositorios.mensalidades.criar({
        aluno_id: alunoId,
        competencia: '2026-11',
        valor_cents: 20000,
        vencimento: '2026-11-10',
        status: 'aberta'
      });

      repositorios.pagamentos.criar({
        mensalidade_id: mensalidadeId,
        valor_pago_cents: 8000,
        data_pagamento: '2026-11-05',
        metodo: 'pix'
      });
      repositorios.pagamentos.criar({
        mensalidade_id: mensalidadeId,
        valor_pago_cents: 5000,
        data_pagamento: '2026-11-06',
        metodo: 'dinheiro'
      });

      expect(repositorios.pagamentos.somarPorMensalidade(mensalidadeId)).toBe(13000);
    } finally {
      fechar();
    }
  });

  it('registra lembrete uma vez e atualiza tentativas no upsert', () => {
    const { repositorios, fechar } = criarRepositorios();
    try {
      const alunoId = criarAluno(repositorios);
      const professorId = repositorios.professores.criar({
        nome: 'Prof',
        especialidade: 'Piano',
        ativo: true
      });
      const turmaId = repositorios.turmas.criar({
        nome: 'Turma',
        professor_id: professorId,
        tipo: 'grupo',
        dia_semana: 1,
        horario: '10:00',
        capacidade: 5,
        ativa: true
      });
      const aulaId = repositorios.aulas.criar({
        turma_id: turmaId,
        data: '2026-11-29',
        horario: '10:00',
        status: 'agendada'
      });

      repositorios.lembretesLog.registrar({
        aulaId,
        alunoId,
        canal: 'telegram',
        status: 'falhou',
        tentativas: 1
      });
      repositorios.lembretesLog.registrar({
        aulaId,
        alunoId,
        canal: 'telegram',
        status: 'enviado',
        tentativas: 2,
        enviadoEm: '2026-11-28T08:00:00Z'
      });

      const registro = repositorios.lembretesLog.obterPorAulaEAluno(aulaId, alunoId);
      expect(registro?.status).toBe('enviado');
      expect(registro?.tentativas).toBe(2);
      expect(repositorios.lembretesLog.listar().length).toBe(1);
    } finally {
      fechar();
    }
  });
});
