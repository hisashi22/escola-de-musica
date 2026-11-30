import { describe, expect, it } from 'vitest';
import type { RegistradorIpc } from '../src/main/ipc/registrarHandlers';
import { registrarHandlers } from '../src/main/ipc/registrarHandlers';
import { GerenciadorSessoes } from '../src/main/seguranca/sessao';
import { CANAIS } from '../src/shared/canais';
import type { Perfil, Resposta, UsuarioDTO } from '../src/shared/tipos';
import {
  codigoDe,
  criarAluno,
  criarAmbiente,
  criarInstrumento,
  relogioFixo
} from './auxiliares';

type Ouvinte = (evento: unknown, entrada: unknown) => unknown;

function criarUsuario(
  servicos: ReturnType<typeof criarAmbiente>['servicos'],
  perfil: Perfil
): number {
  return servicos.usuarios.criar({
    nome: `Usuario ${perfil}`,
    email: `${perfil}@escola.test`,
    perfil,
    ativo: true,
    senha: 'Musica2026!A'
  }).id;
}

function montarIpcs() {
  const ambiente = criarAmbiente(relogioFixo('2026-11-30'));
  const sessoes = new GerenciadorSessoes({
    autenticacao: ambiente.servicos.autenticacao,
    usuarios: ambiente.servicos.repositorios.usuarios
  });
  const canais = new Map<string, Ouvinte>();
  const registrador: RegistradorIpc = {
    handle: (canal, ouvinte) => canais.set(canal, ouvinte)
  };
  registrarHandlers(ambiente.servicos, sessoes, registrador);
  return { ...ambiente, canais };
}

async function invocar<T>(
  canais: Map<string, Ouvinte>,
  canal: string,
  entrada: unknown,
  id: number
): Promise<Resposta<T>> {
  const ouvinte = canais.get(canal);
  if (!ouvinte) {
    throw new Error(`Canal não registrado: ${canal}`);
  }
  return ouvinte({ sender: { id } }, entrada) as Promise<Resposta<T>>;
}

async function codigoIpcs(
  canais: Map<string, Ouvinte>,
  canal: string,
  entrada: unknown,
  id: number
): Promise<string | undefined> {
  const resposta = await invocar<unknown>(canais, canal, entrada, id);
  return resposta.ok ? undefined : resposta.erro.codigo;
}

async function entrar(canais: Map<string, Ouvinte>, perfil: Perfil, id: number) {
  const resposta = await invocar<UsuarioDTO>(canais, CANAIS.AUTH.LOGIN, {
    email: `${perfil}@escola.test`,
    senha: 'Musica2026!A'
  }, id);
  if (!resposta.ok) {
    throw new Error(`Login falhou para ${perfil}: ${resposta.erro.mensagem}`);
  }
}

describe('cancelamento de mensalidade (issue #8)', () => {
  it('registra auditoria e mantém cancelada como estado terminal', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-30'));
    try {
      const usuarioId = criarUsuario(servicos, 'admin');
      const mensalidade = servicos.mensalidades.criar({
        alunoId: criarAluno(servicos),
        competencia: '2026-11',
        valorCents: 10_000,
        vencimento: '2026-11-10'
      });

      const cancelada = servicos.mensalidades.cancelar(
        { id: mensalidade.id, justificativa: 'Aluno transferido para outra unidade' },
        usuarioId
      );

      expect(cancelada.status).toBe('cancelada');
      expect(cancelada.canceladaEm).toBe('2026-11-30T12:00:00Z');
      expect(cancelada.canceladaPorUsuarioId).toBe(usuarioId);
      expect(cancelada.cancelamentoJustificativa).toBe(
        'Aluno transferido para outra unidade'
      );
      expect(servicos.mensalidades.obter(mensalidade.id).status).toBe('cancelada');
      expect(servicos.mensalidades.calcularSaldo({ mensalidadeId: mensalidade.id }).atrasada).toBe(
        false
      );

      expect(
        codigoDe(() =>
          servicos.mensalidades.cancelar({ id: mensalidade.id, justificativa: 'x' }, usuarioId)
        )
      ).toBe('VALIDATION_ERROR');
      expect(
        codigoDe(() =>
          servicos.mensalidades.cancelar(
            { id: mensalidade.id, justificativa: 'Segundo cancelamento' },
            usuarioId
          )
        )
      ).toBe('CONFLITO');
      expect(
        codigoDe(() =>
          servicos.pagamentos.criar({
            mensalidadeId: mensalidade.id,
            valorPagoCents: 10_000,
            dataPagamento: '2026-11-30',
            metodo: 'pix'
          })
        )
      ).toBe('VALIDATION_ERROR');
    } finally {
      fechar();
    }
  });
});

describe('estorno de pagamento (issue #8)', () => {
  function criarMensalidadePaga(servicos: ReturnType<typeof criarAmbiente>['servicos']) {
    const mensalidade = servicos.mensalidades.criar({
      alunoId: criarAluno(servicos),
      competencia: '2026-11',
      valorCents: 10_000,
      vencimento: '2026-11-10'
    });
    const pagamento = servicos.pagamentos.criar({
      mensalidadeId: mensalidade.id,
      valorPagoCents: 10_000,
      dataPagamento: '2026-11-28',
      metodo: 'pix'
    });
    return { mensalidade, pagamento };
  }

  it('limita o estorno ao pago não estornado e recalcula o status', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-30'));
    try {
      const usuarioId = criarUsuario(servicos, 'admin');
      const { mensalidade, pagamento } = criarMensalidadePaga(servicos);
      expect(servicos.mensalidades.obter(mensalidade.id).status).toBe('paga');

      expect(
        codigoDe(() =>
          servicos.pagamentos.estornar(
            { pagamentoId: pagamento.id, valorCents: 10_001, justificativa: 'Valor acima do pago' },
            usuarioId
          )
        )
      ).toBe('VALIDATION_ERROR');

      const primeiro = servicos.pagamentos.estornar(
        {
          pagamentoId: pagamento.id,
          valorCents: 4_000,
          justificativa: 'Depósito em duplicidade',
          metodo: 'pix'
        },
        usuarioId
      );
      expect(primeiro.valorCents).toBe(4_000);
      expect(primeiro.dataEstorno).toBe('2026-11-30');
      expect(primeiro.usuarioId).toBe(usuarioId);
      expect(primeiro.justificativa).toBe('Depósito em duplicidade');

      const saldo = servicos.mensalidades.calcularSaldo({ mensalidadeId: mensalidade.id });
      expect(saldo.pagoCents).toBe(6_000);
      expect(saldo.saldoCents).toBe(4_000);
      expect(saldo.status).toBe('atrasada');
      expect(servicos.mensalidades.obter(mensalidade.id).status).toBe('atrasada');

      const segundo = servicos.pagamentos.estornar(
        { pagamentoId: pagamento.id, valorCents: 6_000, justificativa: 'Devolução integral' },
        usuarioId
      );
      expect(segundo.valorCents).toBe(6_000);
      expect(servicos.mensalidades.calcularSaldo({ mensalidadeId: mensalidade.id }).pagoCents).toBe(
        0
      );
      expect(
        codigoDe(() =>
          servicos.pagamentos.estornar(
            { pagamentoId: pagamento.id, valorCents: 1, justificativa: 'Estorno extra' },
            usuarioId
          )
        )
      ).toBe('VALIDATION_ERROR');

      expect(servicos.pagamentos.obter(pagamento.id).valorPagoCents).toBe(10_000);
      expect(codigoDe(() => servicos.pagamentos.excluir(pagamento.id))).toBe('CONFLITO');
    } finally {
      fechar();
    }
  });

  it('considera estornos ao validar um novo pagamento', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-30'));
    try {
      const usuarioId = criarUsuario(servicos, 'admin');
      const { mensalidade, pagamento } = criarMensalidadePaga(servicos);

      servicos.pagamentos.estornar(
        { pagamentoId: pagamento.id, valorCents: 4_000, justificativa: 'Pagamento duplicado' },
        usuarioId
      );

      expect(
        codigoDe(() =>
          servicos.pagamentos.criar({
            mensalidadeId: mensalidade.id,
            valorPagoCents: 4_001,
            dataPagamento: '2026-11-30',
            metodo: 'pix'
          })
        )
      ).toBe('VALIDATION_ERROR');

      servicos.pagamentos.criar({
        mensalidadeId: mensalidade.id,
        valorPagoCents: 4_000,
        dataPagamento: '2026-11-30',
        metodo: 'pix'
      });
      expect(servicos.mensalidades.obter(mensalidade.id).status).toBe('paga');
      expect(servicos.mensalidades.calcularSaldo({ mensalidadeId: mensalidade.id }).pagoCents).toBe(
        10_000
      );
    } finally {
      fechar();
    }
  });
});

describe('campos calculados de empréstimo', () => {
  it('calcula previsão de 7 dias e atraso sem gravar coluna nova', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-30'));
    try {
      const alunoId = criarAluno(servicos);
      const emprestimo = servicos.emprestimos.criar({
        instrumentoId: criarInstrumento(servicos, 'Violão atrasado'),
        alunoId,
        dataSaida: '2026-11-20'
      });

      expect(emprestimo.previsaoDevolucao).toBe('2026-11-27');
      expect(emprestimo.atrasado).toBe(true);
      expect(servicos.emprestimos.listarAbertos()[0]?.atrasado).toBe(true);
      expect(servicos.emprestimos.obter(emprestimo.id).atrasado).toBe(true);

      const noPrazo = servicos.emprestimos.criar({
        instrumentoId: criarInstrumento(servicos, 'Teclado no prazo'),
        alunoId,
        dataSaida: '2026-11-23'
      });
      expect(noPrazo.previsaoDevolucao).toBe('2026-11-30');
      expect(noPrazo.atrasado).toBe(false);

      const devolvido = servicos.emprestimos.devolver({ id: emprestimo.id });
      expect(devolvido.previsaoDevolucao).toBe('2026-11-27');
      expect(devolvido.atrasado).toBe(false);
    } finally {
      fechar();
    }
  });
});

describe('permissões dos novos canais pelo IPC', () => {
  it('permite cancelar para admin e recepcionista, e estornar somente para admin', async () => {
    const { servicos, canais, fechar } = montarIpcs();
    try {
      criarUsuario(servicos, 'admin');
      criarUsuario(servicos, 'recepcionista');
      criarUsuario(servicos, 'professor');
      await entrar(canais, 'admin', 101);
      await entrar(canais, 'recepcionista', 102);
      await entrar(canais, 'professor', 103);

      const mensalidade = servicos.mensalidades.criar({
        alunoId: criarAluno(servicos),
        competencia: '2026-11',
        valorCents: 10_000,
        vencimento: '2026-11-10'
      });
      const pagamento = servicos.pagamentos.criar({
        mensalidadeId: mensalidade.id,
        valorPagoCents: 5_000,
        dataPagamento: '2026-11-28',
        metodo: 'pix'
      });
      const cancelar = { id: mensalidade.id, justificativa: 'Cancelamento autorizado' };
      const estornar = {
        pagamentoId: pagamento.id,
        valorCents: 1_000,
        justificativa: 'Estorno autorizado'
      };

      expect(
        await codigoIpcs(canais, CANAIS.MENSALIDADE_NEGOCIO.CANCELAR, cancelar, 103)
      ).toBe('NAO_AUTORIZADO');
      expect(
        await codigoIpcs(canais, CANAIS.MENSALIDADE_NEGOCIO.CANCELAR, cancelar, 102)
      ).toBeUndefined();
      expect(servicos.mensalidades.obter(mensalidade.id).status).toBe('cancelada');

      expect(
        await codigoIpcs(canais, CANAIS.PAGAMENTO_NEGOCIO.ESTORNAR, estornar, 103)
      ).toBe('NAO_AUTORIZADO');
      expect(
        await codigoIpcs(canais, CANAIS.PAGAMENTO_NEGOCIO.ESTORNAR, estornar, 102)
      ).toBe('NAO_AUTORIZADO');
      expect(
        await codigoIpcs(canais, CANAIS.PAGAMENTO_NEGOCIO.ESTORNAR, estornar, 101)
      ).toBeUndefined();
      expect(servicos.repositorios.estornos.somarPorPagamento(pagamento.id)).toBe(1_000);
    } finally {
      fechar();
    }
  });
});
