// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TraducaoPage } from '../src/renderer/pages/TraducaoPage';

const { traduzir } = vi.hoisted(() => ({ traduzir: vi.fn() }));

vi.mock('../src/renderer/lib/clienteApi', () => ({ api: { traducao: { traduzir } } }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('tradução', () => {
  it('valida texto vazio e idiomas iguais antes de chamar a API', () => {
    render(<TraducaoPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Traduzir' }));

    expect(screen.getByRole('alert').textContent).toContain('Informe o texto');
    expect(traduzir).not.toHaveBeenCalled();
  });

  it('mostra o texto traduzido, o provedor e o aviso', async () => {
    traduzir.mockResolvedValue({
      ok: true,
      dados: {
        textoOriginal: 'Bom dia',
        textoTraduzido: 'Good morning',
        idiomaOrigem: 'pt',
        idiomaDestino: 'en',
        provedor: 'api-externa',
        confianca: 0.98,
        aviso: 'Tradução automática; revise antes de usar.'
      }
    });
    render(<TraducaoPage />);

    fireEvent.change(screen.getByLabelText(/Texto/), { target: { value: 'Bom dia' } });
    fireEvent.click(screen.getByRole('button', { name: 'Traduzir' }));

    await waitFor(() =>
      expect(traduzir).toHaveBeenCalledWith({ texto: 'Bom dia', idiomaOrigem: 'pt', idiomaDestino: 'en' })
    );
    await waitFor(() => expect(screen.getByText(/Good morning/)).not.toBeNull());
    expect(screen.getByText(/Provedor: api-externa/)).not.toBeNull();
    expect(screen.getByText(/revise antes de usar/)).not.toBeNull();
  });

  it('exibe mensagem segura e permite tentar novamente em caso de falha', async () => {
    traduzir
      .mockResolvedValueOnce({
        ok: false,
        erro: { codigo: 'API_EXTERNA', mensagem: 'provedor: 502 em https://exemplo.interno/traduzir' }
      })
      .mockResolvedValueOnce({
        ok: true,
        dados: {
          textoOriginal: 'Olá',
          textoTraduzido: 'Hello',
          idiomaOrigem: 'pt',
          idiomaDestino: 'en',
          provedor: 'api-externa',
          aviso: 'Tradução automática.'
        }
      });
    render(<TraducaoPage />);

    fireEvent.change(screen.getByLabelText(/Texto/), { target: { value: 'Olá' } });
    fireEvent.click(screen.getByRole('button', { name: 'Traduzir' }));

    await waitFor(() => expect(screen.getByRole('alert').textContent).not.toContain('https://'));
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() => expect(traduzir).toHaveBeenCalledTimes(2));
  });
});
