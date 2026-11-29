// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AulaDTO } from '../src/shared/tipos';
import { AcoesRapidas } from '../src/renderer/pages/AulasPage';

const { alterarStatus, notificar, recarregar } = vi.hoisted(() => ({
  alterarStatus: vi.fn(),
  notificar: vi.fn(),
  recarregar: vi.fn(async () => undefined)
}));

vi.mock('../src/renderer/lib/clienteApi', () => ({ api: { aula: { alterarStatus } } }));
vi.mock('../src/renderer/hooks/useSessao', () => ({
  useSessao: () => ({
    usuario: { id: 1, nome: 'Anna', perfil: 'admin' },
    perfil: 'admin',
    definirUsuario: () => undefined,
    pode: () => true
  })
}));

const aula: AulaDTO = {
  id: 7,
  turmaId: 3,
  data: '2026-11-30',
  horario: '19:00',
  status: 'agendada',
  criadoEm: '2026-11-01',
  atualizadoEm: '2026-11-01'
};

function renderizar(): void {
  render(<AcoesRapidas aula={aula} recarregar={recarregar} notificar={notificar} />);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ações rápidas de aula', () => {
  it('marca como realizada usando o canal de alteração de status', async () => {
    alterarStatus.mockResolvedValue({ ok: true, dados: { ...aula, status: 'realizada' } });
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Marcar realizada' }));

    await waitFor(() => expect(alterarStatus).toHaveBeenCalledWith({ id: 7, status: 'realizada' }));
    await waitFor(() => expect(recarregar).toHaveBeenCalledOnce());
    expect(notificar).toHaveBeenCalledWith('sucesso', 'Aula marcada como realizada.');
  });

  it('pede confirmação antes de cancelar', async () => {
    alterarStatus.mockResolvedValue({ ok: true, dados: { ...aula, status: 'cancelada' } });
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar aula' }));
    expect(screen.getByRole('dialog')).not.toBeNull();
    expect(alterarStatus).not.toHaveBeenCalled();

    const confirmar = screen.getAllByRole('button', { name: 'Cancelar aula' })[1];
    fireEvent.click(confirmar);
    await waitFor(() => expect(alterarStatus).toHaveBeenCalledWith({ id: 7, status: 'cancelada' }));
  });

  it('mostra erro seguro se o backend recusar', async () => {
    alterarStatus.mockResolvedValue({
      ok: false,
      erro: { codigo: 'CONFLITO', mensagem: 'at /src/main/aulas.ts:88' }
    });
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Marcar realizada' }));

    await waitFor(() => expect(notificar).toHaveBeenCalledWith('erro', expect.not.stringContaining('/src/main')));
    expect(recarregar).not.toHaveBeenCalled();
  });
});
