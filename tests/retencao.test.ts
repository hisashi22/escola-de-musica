import { describe, expect, it } from 'vitest';
import { NOME_ANONIMIZADO } from '../src/main/repositorios/cadastros';
import type { Servicos } from '../src/main/services';
import { subtrairAnos } from '../src/main/services/relogio';
import { criarAluno, criarAmbiente, criarProfessor, criarTurma, relogioFixo } from './auxiliares';

type Ambiente = ReturnType<typeof criarAmbiente>['servicos'];

interface OpcoesAluno {
  readonly ativo?: boolean;
  readonly criadoEm?: string;
  readonly atualizadoEm?: string;
  readonly email?: string;
  readonly comChat?: boolean;
}

function criarAlunoComDatas(servicos: Ambiente, nome: string, opcoes: OpcoesAluno = {}): number {
  const criadoEm = opcoes.criadoEm ?? '2019-01-01T12:00:00Z';
  const comChat = opcoes.comChat ?? false;
  return servicos.repositorios.alunos.criar({
    nome,
    email: opcoes.email,
    telefone: '11999999999',
    cep: '01001000',
    logradouro: 'Rua das Flores',
    numero: '10',
    complemento: 'Apto 1',
    bairro: 'Sé',
    cidade: 'São Paulo',
    uf: 'SP',
    opt_in_lembrete: comChat,
    telegram_chat_id: comChat ? '12345' : null,
    consentimento_em: comChat ? '2019-01-01T12:00:00Z' : null,
    ativo: opcoes.ativo ?? true,
    criado_em: criadoEm,
    atualizado_em: opcoes.atualizadoEm ?? criadoEm
  });
}

function criarHistorico(
  servicos: Ambiente,
  alunoId: number,
  competencia: string,
  vencimento: string,
  dataPagamento: string,
  estorno?: { readonly data: string; readonly usuarioId: number }
): number {
  const mensalidadeId = servicos.repositorios.mensalidades.criar({
    aluno_id: alunoId,
    competencia,
    valor_cents: 10_000,
    vencimento,
    status: 'paga',
    criado_em: `${vencimento}T12:00:00Z`,
    atualizado_em: `${dataPagamento}T12:00:00Z`
  });
  const pagamentoId = servicos.repositorios.pagamentos.criar({
    mensalidade_id: mensalidadeId,
    valor_pago_cents: 10_000,
    data_pagamento: dataPagamento,
    metodo: 'pix',
    criado_em: `${dataPagamento}T12:00:00Z`
  });
  if (estorno) {
    servicos.repositorios.estornos.criar({
      pagamento_id: pagamentoId,
      valor_cents: 1_000,
      data_estorno: estorno.data,
      usuario_id: estorno.usuarioId,
      justificativa: 'Pagamento em duplicidade',
      criado_em: `${estorno.data}T12:00:00Z`
    });
  }
  return mensalidadeId;
}

function criarLog(servicos: Ambiente, alunoId: number, horario: string, criadoEm: string): void {
  const turmaId = criarTurma(servicos, criarProfessor(servicos, `Professor ${horario}`));
  const aula = servicos.aulas.criar({
    turmaId,
    data: '2026-12-01',
    horario
  });
  servicos.repositorios.lembretesLog.criar({
    aula_id: aula.id,
    aluno_id: alunoId,
    canal: 'telegram',
    status: 'enviado',
    tentativas: 1,
    enviado_em: criadoEm,
    detalhes: ' diagnóstico interno ',
    criado_em: criadoEm
  });
}

describe('job de retenção (LGPD)', () => {
  it('anonimiza apenas inativos com movimentação anterior a 5 anos e preserva totalizadores', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-30'));
    try {
      const usuarioId = servicos.usuarios.criar({
        nome: 'Admin',
        email: 'admin@escola.test',
        perfil: 'admin',
        ativo: true,
        senha: 'Musica2026!A'
      }).id;

      const antigo = criarAlunoComDatas(servicos, 'Aluno Antigo', {
        ativo: false,
        email: 'antigo@escola.test',
        comChat: true
      });
      const mensalidadeId = criarHistorico(
        servicos,
        antigo,
        '2020-01',
        '2020-01-10',
        '2020-01-05'
      );

      const noLimite = criarAlunoComDatas(servicos, 'Aluno No Limite', {
        ativo: false,
        email: 'limite@escola.test',
        criadoEm: '2021-11-30T12:00:00Z'
      });
      const recente = criarAlunoComDatas(servicos, 'Aluno Recente', {
        ativo: false,
        email: 'recente@escola.test'
      });
      criarHistorico(servicos, recente, '2021-12', '2021-12-10', '2021-12-05');

      const comEstornoRecente = criarAlunoComDatas(servicos, 'Aluno Com Estorno', {
        ativo: false,
        email: 'estorno@escola.test'
      });
      criarHistorico(servicos, comEstornoRecente, '2020-02', '2020-02-10', '2020-02-05', {
        data: '2022-01-10',
        usuarioId
      });

      const ativo = criarAlunoComDatas(servicos, 'Aluno Ativo', {
        email: 'ativo@escola.test'
      });

      const resumo = servicos.retencao.executar();
      expect(resumo).toEqual({
        corteFinanceiro: '2021-11-30',
        corteLembretes: '2024-11-30',
        alunosAnonimizados: 1,
        lembretesExcluidos: 0
      });

      const anonimizado = servicos.repositorios.alunos.obter(antigo);
      expect(anonimizado?.nome).toBe(NOME_ANONIMIZADO);
      expect(anonimizado?.email).toBeUndefined();
      expect(anonimizado?.telefone).toBeUndefined();
      expect(anonimizado?.cep).toBe('00000000');
      expect(anonimizado?.logradouro).toBe('REMOVIDO');
      expect(anonimizado?.uf).toBe('XX');
      expect(anonimizado?.optInLembrete).toBe(false);
      expect(anonimizado?.telegramChatId).toBeUndefined();
      expect(anonimizado?.consentimentoEm).toBeUndefined();

      expect(servicos.repositorios.pagamentos.somarPorMensalidade(mensalidadeId)).toBe(10_000);
      expect(servicos.repositorios.mensalidades.obter(mensalidadeId)?.status).toBe('paga');
      expect(servicos.repositorios.alunos.obter(noLimite)?.nome).toBe('Aluno No Limite');
      expect(servicos.repositorios.alunos.obter(recente)?.nome).toBe('Aluno Recente');
      expect(servicos.repositorios.alunos.obter(comEstornoRecente)?.nome).toBe('Aluno Com Estorno');
      expect(servicos.repositorios.alunos.obter(ativo)?.nome).toBe('Aluno Ativo');

      expect(servicos.retencao.executar().alunosAnonimizados).toBe(0);
      expect(servicos.repositorios.alunos.obter(antigo)?.nome).toBe(NOME_ANONIMIZADO);
    } finally {
      fechar();
    }
  });

  it('exclui logs de lembretes anteriores a 2 anos e mantém o limite', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-30'));
    try {
      const alunoId = criarAluno(servicos, 'Aluno Com Lembretes');
      criarLog(servicos, alunoId, '10:00', '2024-11-29T12:00:00Z');
      criarLog(servicos, alunoId, '11:00', '2024-11-30T12:00:00Z');
      criarLog(servicos, alunoId, '12:00', '2026-11-29T12:00:00Z');

      const resumo = servicos.retencao.executar();
      expect(resumo.lembretesExcluidos).toBe(1);
      expect(
        servicos.repositorios.lembretesLog
          .listar()
          .map((lembrete) => lembrete.enviadoEm)
          .sort()
      ).toEqual(['2024-11-30T12:00:00Z', '2026-11-29T12:00:00Z']);
      expect(servicos.retencao.executar().lembretesExcluidos).toBe(0);
    } finally {
      fechar();
    }
  });

  it('ajusta 29/02 ao subtrair anos', () => {
    expect(subtrairAnos('2024-02-29', 5)).toBe('2019-02-28');
    expect(subtrairAnos('2026-11-30', 5)).toBe('2021-11-30');
  });
});
