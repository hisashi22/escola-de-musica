import { describe, expect, it } from 'vitest';
import { codigoDe, criarAluno, criarAmbiente, relogioFixo } from './auxiliares';

describe('regras financeiras adotadas pela frente Ana Júlia', () => {
  it('rejeita pagamento acima do saldo sem alterar status nem saldo', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-28'));
    try {
      const mensalidade = servicos.mensalidades.criar({
        alunoId: criarAluno(servicos),
        competencia: '2026-11',
        valorCents: 10_000,
        vencimento: '2026-11-10'
      });

      expect(
        codigoDe(() =>
          servicos.pagamentos.criar({
            mensalidadeId: mensalidade.id,
            valorPagoCents: 10_001,
            dataPagamento: '2026-11-28',
            metodo: 'pix'
          })
        )
      ).toBe('VALIDATION_ERROR');

      const saldo = servicos.mensalidades.calcularSaldo({ mensalidadeId: mensalidade.id });
      expect(saldo.pagoCents).toBe(0);
      expect(saldo.saldoCents).toBe(10_000);
      expect(servicos.mensalidades.obter(mensalidade.id).status).toBe('atrasada');
    } finally {
      fechar();
    }
  });

  it('rejeita pagamento extra depois da quitação', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-28'));
    try {
      const mensalidade = servicos.mensalidades.criar({
        alunoId: criarAluno(servicos),
        competencia: '2026-11',
        valorCents: 10_000,
        vencimento: '2026-11-30'
      });

      servicos.pagamentos.criar({
        mensalidadeId: mensalidade.id,
        valorPagoCents: 10_000,
        dataPagamento: '2026-11-28',
        metodo: 'pix'
      });

      expect(
        codigoDe(() =>
          servicos.pagamentos.criar({
            mensalidadeId: mensalidade.id,
            valorPagoCents: 1,
            dataPagamento: '2026-11-28',
            metodo: 'pix'
          })
        )
      ).toBe('VALIDATION_ERROR');

      expect(servicos.mensalidades.obter(mensalidade.id).status).toBe('paga');
      expect(servicos.mensalidades.calcularSaldo({ mensalidadeId: mensalidade.id }).pagoCents).toBe(
        10_000
      );
    } finally {
      fechar();
    }
  });

  it('permite ajustar um pagamento existente até o limite do saldo', () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-28'));
    try {
      const mensalidade = servicos.mensalidades.criar({
        alunoId: criarAluno(servicos),
        competencia: '2026-11',
        valorCents: 10_000,
        vencimento: '2026-11-30'
      });

      const pagamento = servicos.pagamentos.criar({
        mensalidadeId: mensalidade.id,
        valorPagoCents: 4_000,
        dataPagamento: '2026-11-28',
        metodo: 'pix'
      });

      expect(
        servicos.pagamentos.atualizar({ id: pagamento.id, valorPagoCents: 10_000 }).valorPagoCents
      ).toBe(10_000);

      expect(
        codigoDe(() => servicos.pagamentos.atualizar({ id: pagamento.id, valorPagoCents: 10_001 }))
      ).toBe('VALIDATION_ERROR');

      expect(servicos.mensalidades.obter(mensalidade.id).status).toBe('paga');
    } finally {
      fechar();
    }
  });
});
