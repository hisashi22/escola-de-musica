// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EmprestimoDTO, RegistroLembreteDTO } from '../src/shared/tipos';
import { AcaoDevolucao } from '../src/renderer/pages/EmprestimosPage';
import { LembretesPage } from '../src/renderer/pages/LembretesPage';

const { devolver, processarAmanha, listar, notificar, recarregar } = vi.hoisted(() => ({
  devolver: vi.fn(),
  processarAmanha: vi.fn(),
  listar: vi.fn(),
  notificar: vi.fn(),
  recarregar: vi.fn(async () => undefined)
}));

vi.mock('../src/renderer/lib/clienteApi', () => ({
  api: { emprestimo: { devolver }, lembrete: { processarAmanha, listar } }
}));

let pode = true;

vi.mock('../src/renderer/hooks/useSessao', () => ({
  useSessao: () => ({ pode: () => pode })
}));

const adicionar = vi.fn();
vi.mock('../src/renderer/hooks/useToasts', () => ({
  useToasts: () => ({ itens: [], adicionar, fechar: vi.fn() })
}));

const emprestimo: EmprestimoDTO = {
  id: 4,
  instrumentoId: 2,
  alunoId: 3,
  dataSaida: '2026-11-20',
  criadoEm: '2026-11-20',
  atualizadoEm: '2026-11-20'
};

const registro: RegistroLembreteDTO = {
  id: 1,
  aulaId: 9,
  alunoId: 3,
  canal: 'telegram',
  status: 'dry_run',
  tentativas: 0
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  pode = true;
});

describe('devolução de empréstimo', () => {
  it('registra devolução usando o canal do contrato', async () => {
    devolver.mockResolvedValue({ ok: true, dados: { ...emprestimo, dataDevolucao: '2026-11-29' } });
    render(<AcaoDevolucao emprestimo={emprestimo} recarregar={recarregar} notificar={notificar} />);

    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolução' }));

    await waitFor(() => expect(devolver).toHaveBeenCalledWith({ id: 4, dataDevolucao: expect.any(String) }));
    await waitFor(() => expect(recarregar).toHaveBeenCalledOnce());
    expect(notificar).toHaveBeenCalledWith('sucesso', 'Devolução registrada.');
  });

  it('esconde a ação para empréstimo já devolvido', () => {
    render(
      <AcaoDevolucao
        emprestimo={{ ...emprestimo, dataDevolucao: '2026-11-28' }}
        recarregar={recarregar}
        notificar={notificar}
      />
    );
    expect(screen.queryByRole('button', { name: 'Registrar devolução' })).toBeNull();
  });

  it('mostra mensagem segura se o serviço recusar a devolução', async () => {
    devolver.mockResolvedValue({
      ok: false,
      erro: { codigo: 'CONFLITO', mensagem: 'sqlite: constraint failed em /src/main/operacao.ts' }
    });
    render(<AcaoDevolucao emprestimo={emprestimo} recarregar={recarregar} notificar={notificar} />);

    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolução' }));

    await waitFor(() => expect(notificar).toHaveBeenCalledWith('erro', expect.not.stringContaining('/src/main')));
    expect(recarregar).not.toHaveBeenCalled();
  });
});

describe('lembretes', () => {
  it('simula sem enviar e carrega o log', async () => {
    processarAmanha.mockResolvedValue({
      ok: true,
      dados: { processadas: 2, enviadas: 0, falhas: 0, puladas: 1, dryRun: true }
    });
    listar.mockResolvedValue({ ok: true, dados: [registro] });
    render(<LembretesPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Simular processamento' }));

    await waitFor(() => expect(processarAmanha).toHaveBeenCalledWith({ dryRun: true }));
    await waitFor(() => expect(screen.getAllByText('Simulação').length).toBeGreaterThan(0));
    expect(adicionar).toHaveBeenCalledWith('sucesso', 'Simulação concluída.');

    fireEvent.click(screen.getByRole('button', { name: 'Carregar log' }));
    await waitFor(() => expect(listar).toHaveBeenCalledWith({}));
    await waitFor(() => expect(screen.getByText('1 registro(s)')).not.toBeNull());
  });

  it('pede confirmação antes de processar envios reais', async () => {
    processarAmanha.mockResolvedValue({
      ok: true,
      dados: { processadas: 1, enviadas: 1, falhas: 0, puladas: 0, dryRun: false }
    });
    listar.mockResolvedValue({ ok: true, dados: [] });
    render(<LembretesPage />);

    fireEvent.click(screen.getByLabelText('Simular (dry run)'));
    fireEvent.click(screen.getByRole('button', { name: 'Processar envios' }));
    expect(screen.getByRole('dialog')).not.toBeNull();
    expect(processarAmanha).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Processar', exact: true }));
    await waitFor(() => expect(processarAmanha).toHaveBeenCalledWith({ dryRun: false }));
  });

  it('não oferece envio real sem permissão', () => {
    pode = false;
    render(<LembretesPage />);
    fireEvent.click(screen.getByLabelText('Simular (dry run)'));
    expect(screen.getByRole('button', { name: 'Processar envios' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/não tem permissão para visualizar este log/)).not.toBeNull();
  });
});
