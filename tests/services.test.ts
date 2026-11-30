import { describe, expect, it } from 'vitest';
import { ErroDeDominio, responder } from '../src/main/erros';
import { ServicoPrecificacao } from '../src/main/services/precificacao';
import {
  codigoDe,
  criarAluno,
  criarAmbiente,
  criarInstrumento,
  criarProfessor,
  criarTurma,
  instrumentoEstudoId,
  relogioFixo
} from './auxiliares';

describe('services de cadastro', () => {
  it('faz CRUD e esconde registros inativos da listagem padrão', () => {
    const { servicos, fechar } = criarAmbiente();
    try {
      const aluno = servicos.alunos.criar({
        nome: 'Ana',
        cep: '01001-000',
        logradouro: 'Praça da Sé',
        numero: '10',
        bairro: 'Sé',
        cidade: 'São Paulo',
        uf: 'SP'
      });

      expect(aluno.cep).toBe('01001000');
      expect(aluno.optInLembrete).toBe(false);
      expect(servicos.alunos.listar()).toHaveLength(1);

      expect(servicos.alunos.atualizar({ id: aluno.id, nome: 'Ana Maria' }).nome).toBe('Ana Maria');
      servicos.alunos.excluir(aluno.id);

      expect(servicos.alunos.listar()).toHaveLength(0);
      expect(servicos.alunos.listar({ ativo: false })).toHaveLength(1);
      expect(servicos.alunos.obter(aluno.id).ativo).toBe(false);
    } finally {
      fechar();
    }
  });

  it('rejeita payload inválido e campo extra', () => {
    const { servicos, fechar } = criarAmbiente();
    try {
      const base = {
        nome: 'Ana',
        cep: '01001000',
        logradouro: 'Praça da Sé',
        numero: '10',
        bairro: 'Sé',
        cidade: 'São Paulo',
        uf: 'SP'
      };

      expect(codigoDe(() => servicos.alunos.criar({ ...base, cep: '123' }))).toBe(
        'VALIDATION_ERROR'
      );
      expect(codigoDe(() => servicos.alunos.criar({ ...base, nome: '' }))).toBe('VALIDATION_ERROR');
      expect(codigoDe(() => servicos.alunos.criar({ ...base, perfil: 'admin' }))).toBe(
        'VALIDATION_ERROR'
      );
      expect(codigoDe(() => servicos.alunos.obter('1'))).toBe('VALIDATION_ERROR');
      expect(codigoDe(() => servicos.alunos.obter(999))).toBe('NAO_ENCONTRADO');
    } finally {
      fechar();
    }
  });

  it('exige chat para opt-in e revoga consentimento no opt-out', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-28'));
    try {
      const base = {
        nome: 'Bia',
        cep: '01001000',
        logradouro: 'Rua A',
        numero: '1',
        bairro: 'Sé',
        cidade: 'São Paulo',
        uf: 'SP',
        optInLembrete: true
      };

      expect(codigoDe(() => servicos.alunos.criar(base))).toBe('VALIDATION_ERROR');

      const aluno = servicos.alunos.criar({ ...base, telegramChatId: '42' });
      expect(aluno.consentimentoEm).toBe('2026-11-28T12:00:00Z');

      const revogado = servicos.alunos.atualizar({ id: aluno.id, optInLembrete: false });
      expect(revogado.telegramChatId).toBeUndefined();
      expect(revogado.consentimentoEm).toBeUndefined();
    } finally {
      fechar();
    }
  });
});

describe('regras de ensino', () => {
  it('respeita capacidade e unicidade de matrícula', () => {
    const { servicos, fechar } = criarAmbiente();
    try {
      const professorId = criarProfessor(servicos);
      const turmaId = criarTurma(servicos, professorId, 1);
      const alunoA = criarAluno(servicos, 'Aluno A');
      const alunoB = criarAluno(servicos, 'Aluno B');
      const estudoId = instrumentoEstudoId(servicos);
      const dados = {
        turmaId,
        instrumentoEstudoId: estudoId,
        dataMatricula: '2026-11-28'
      };

      const matricula = servicos.matriculas.criar({ ...dados, alunoId: alunoA });
      expect(matricula.ativa).toBe(true);

      expect(codigoDe(() => servicos.matriculas.criar({ ...dados, alunoId: alunoA }))).toBe(
        'CONFLITO'
      );
      expect(codigoDe(() => servicos.matriculas.criar({ ...dados, alunoId: alunoB }))).toBe(
        'CONFLITO'
      );

      // A matrícula existente não pode conflitar com ela mesma numa atualização.
      expect(
        codigoDe(() => servicos.matriculas.atualizar({ id: matricula.id, dataMatricula: '2026-11-29' }))
      ).toBeUndefined();

      servicos.matriculas.excluir(matricula.id);
      expect(servicos.matriculas.criar({ ...dados, alunoId: alunoB }).ativa).toBe(true);
    } finally {
      fechar();
    }
  });

  it('impede turma individual com capacidade diferente de 1', () => {
    const { servicos, fechar } = criarAmbiente();
    try {
      const professorId = criarProfessor(servicos);
      expect(
        codigoDe(() =>
          criarTurma(servicos, professorId, 2, 'individual')
        )
      ).toBe('VALIDATION_ERROR');
      expect(criarTurma(servicos, professorId, 1, 'individual')).toBeGreaterThan(0);
    } finally {
      fechar();
    }
  });

  it('valida transições de status da aula', () => {
    const { servicos, fechar } = criarAmbiente();
    try {
      const professorId = criarProfessor(servicos);
      const turmaId = criarTurma(servicos, professorId);
      const aula = servicos.aulas.criar({
        turmaId,
        data: '2026-11-29',
        horario: '10:00'
      });

      expect(aula.status).toBe('agendada');
      expect(servicos.aulas.alterarStatus({ id: aula.id, status: 'realizada' }).status).toBe(
        'realizada'
      );
      expect(codigoDe(() => servicos.aulas.alterarStatus({ id: aula.id, status: 'agendada' }))).toBe(
        'CONFLITO'
      );
      expect(codigoDe(() => servicos.aulas.alterarStatus({ id: aula.id, status: 'invalido' }))).toBe(
        'VALIDATION_ERROR'
      );
    } finally {
      fechar();
    }
  });
});

describe('regras financeiras', () => {
  it('calcula saldo, atraso e atualiza status após pagamentos parciais', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-28'));
    try {
      const alunoId = criarAluno(servicos);
      const mensalidade = servicos.mensalidades.criar({
        alunoId,
        competencia: '2026-10',
        valorCents: 20_000,
        vencimento: '2026-10-10'
      });

      expect(mensalidade.status).toBe('atrasada');

      servicos.pagamentos.criar({
        mensalidadeId: mensalidade.id,
        valorPagoCents: 8_000,
        dataPagamento: '2026-10-05',
        metodo: 'pix'
      });

      const saldo = servicos.mensalidades.calcularSaldo({ mensalidadeId: mensalidade.id });
      expect(saldo.pagoCents).toBe(8_000);
      expect(saldo.saldoCents).toBe(12_000);
      expect(saldo.atrasada).toBe(true);
      expect(saldo.diasAtraso).toBe(49);
      expect(servicos.mensalidades.listarAtrasadas()).toHaveLength(1);

      servicos.pagamentos.criar({
        mensalidadeId: mensalidade.id,
        valorPagoCents: 12_000,
        dataPagamento: '2026-11-27',
        metodo: 'pix'
      });

      expect(servicos.mensalidades.obter(mensalidade.id).status).toBe('paga');
      expect(servicos.mensalidades.calcularSaldo({ mensalidadeId: mensalidade.id }).saldoCents).toBe(0);
      expect(servicos.mensalidades.listarAtrasadas()).toHaveLength(0);
    } finally {
      fechar();
    }
  });

  it('rejeita pagamento de mensalidade cancelada e payload inválido', () => {
    const { servicos, fechar } = criarAmbiente();
    try {
      const mensalidade = servicos.mensalidades.criar({
        alunoId: criarAluno(servicos),
        competencia: '2026-11',
        valorCents: 10_000,
        vencimento: '2026-11-30'
      });
      servicos.repositorios.mensalidades.atualizarStatus(mensalidade.id, 'cancelada');

      expect(
        codigoDe(() =>
          servicos.pagamentos.criar({
            mensalidadeId: mensalidade.id,
            valorPagoCents: 1_000,
            dataPagamento: '2026-11-28',
            metodo: 'pix'
          })
        )
      ).toBe('VALIDATION_ERROR');

      expect(
        codigoDe(() =>
          servicos.pagamentos.criar({
            mensalidadeId: mensalidade.id,
            valorPagoCents: -1,
            dataPagamento: '2026-11-28',
            metodo: 'pix'
          })
        )
      ).toBe('VALIDATION_ERROR');
    } finally {
      fechar();
    }
  });
});

describe('regras de operação', () => {
  it('controla disponibilidade do instrumento no empréstimo e na devolução', () => {
    const { servicos, fechar } = criarAmbiente();
    try {
      const instrumentoId = criarInstrumento(servicos);
      const alunoId = criarAluno(servicos);
      const emprestimo = servicos.emprestimos.criar({
        instrumentoId,
        alunoId,
        dataSaida: '2026-11-28'
      });

      expect(servicos.instrumentos.obter(instrumentoId).disponivel).toBe(false);
      expect(servicos.emprestimos.listarAbertos()).toHaveLength(1);

      expect(
        codigoDe(() =>
          servicos.emprestimos.criar({ instrumentoId, alunoId, dataSaida: '2026-11-28' })
        )
      ).toBe('CONFLITO');

      const devolvido = servicos.emprestimos.devolver({
        id: emprestimo.id,
        dataDevolucao: '2026-11-29'
      });
      expect(devolvido.dataDevolucao).toBe('2026-11-29');
      expect(servicos.instrumentos.obter(instrumentoId).disponivel).toBe(true);
      expect(servicos.emprestimos.listarAbertos()).toHaveLength(0);
      expect(codigoDe(() => servicos.emprestimos.devolver({ id: emprestimo.id }))).toBe('CONFLITO');
    } finally {
      fechar();
    }
  });

  it('recalcula preço com cotação manual e exige justificativa', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-28'));
    try {
      const produto = servicos.produtos.criar({
        nome: 'Violão',
        precoUsdCents: 10_000,
        margemBps: 1_000,
        estoque: 2
      });

      expect(
        codigoDe(() =>
          servicos.produtos.recalcularPreco({ id: produto.id, novaCotacaoMicros: 5_300_000 })
        )
      ).toBe('VALIDATION_ERROR');

      const recalculado = servicos.produtos.recalcularPreco({
        id: produto.id,
        novaCotacaoMicros: 5_300_000,
        justificativa: 'Cotação do dia informada pelo administrador'
      });

      expect(recalculado.precoBrlCents).toBe(58_300);
      expect(recalculado.cotacaoFonte).toBe('manual');
      expect(recalculado.cotacaoData).toBe('2026-11-28');
      expect(new ServicoPrecificacao().calcular(10_000, 5_300_000, 0)).toBe(53_000);
    } finally {
      fechar();
    }
  });

  it('armazena senha com hash e nunca a devolve ao renderer', () => {
    const { servicos, fechar } = criarAmbiente();
    try {
      const usuario = servicos.usuarios.criar({
        nome: 'Admin',
        email: 'Admin@Escola.test',
        perfil: 'admin',
        ativo: true,
        senha: 'Musica2026!A'
      });

      expect(usuario.email).toBe('admin@escola.test');
      expect(Object.keys(usuario)).not.toContain('senhaHash');
      expect(Object.keys(usuario)).not.toContain('senha_hash');

      const credencial = servicos.repositorios.usuarios.obterPorEmailComHash('admin@escola.test');
      expect(credencial?.senhaHash).toBeDefined();
      expect(credencial?.senhaHash).not.toBe('Musica2026!A');

      expect(
        codigoDe(() =>
          servicos.usuarios.criar({
            nome: 'Outro',
            email: 'admin@escola.test',
            perfil: 'admin',
            ativo: true,
            senha: 'Musica2026!B'
          })
        )
      ).toBe('CONFLITO');
    } finally {
      fechar();
    }
  });
});

describe('conversão de erros para IPC', () => {
  it('mantém códigos de domínio e esconde falhas internas', () => {
    const esperado = responder(() => {
      throw new ErroDeDominio('NAO_AUTORIZADO', 'Sem permissão');
    });
    expect(esperado.ok).toBe(false);
    if (!esperado.ok) {
      expect(esperado.erro.codigo).toBe('NAO_AUTORIZADO');
      expect(esperado.erro.mensagem).toBe('Sem permissão');
    }

    const inesperado = responder(() => {
      throw new Error('detalhe sensível de SQL');
    });
    expect(inesperado.ok).toBe(false);
    if (!inesperado.ok) {
      expect(inesperado.erro.codigo).toBe('INTERNO');
      expect(inesperado.erro.mensagem).not.toContain('SQL');
    }
  });
});
