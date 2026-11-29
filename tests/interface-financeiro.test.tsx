// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CampoDinheiro } from '../src/renderer/features/CampoDinheiro';
import { CotacaoBar } from '../src/renderer/pages/ProdutosPage';

const { consultar } = vi.hoisted(() => ({ consultar: vi.fn() }));

vi.mock('../src/renderer/lib/clienteApi', () => ({ api: { cotacao: { consultar } } }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('campo de dinheiro em pt-BR', () => {
  it('entrega centavos inteiros ao formulário', () => {
    const onChangeCents = vi.fn();
    render(<CampoDinheiro id="valor" label="Valor" valorCents={0} onChangeCents={onChangeCents} />);

    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '1.234,56' } });
    expect(onChangeCents).toHaveBeenCalledWith(123456);
  });

  it('avisa valor inválido sem enviar número ao backend', () => {
    const onChangeCents = vi.fn();
    render(<CampoDinheiro id="valor" label="Valor" valorCents={0} onChangeCents={onChangeCents} />);

    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: 'abc' } });
    expect(screen.getByRole('alert').textContent).toContain('valor em reais');
    expect(onChangeCents).toHaveBeenCalledWith(undefined);
  });
});

describe('consulta de cotação', () => {
  it('mostra taxa, data e rótulo de conferência manual', async () => {
    consultar.mockResolvedValue({
      ok: true,
      dados: {
        moedaOrigem: 'USD',
        moedaDestino: 'BRL',
        taxaMicros: 5_432_100_000,
        data: '2026-11-29',
        fonte: 'manual'
      }
    });

    render(<CotacaoBar />);
    fireEvent.click(screen.getByRole('button', { name: 'Consultar cotação' }));

    await waitFor(() => expect(consultar).toHaveBeenCalledWith({ moedaOrigem: 'USD', moedaDestino: 'BRL' }));
    await waitFor(() => expect(screen.getByText(/5\.432,100000/)).not.toBeNull());
    expect(screen.getByTitle(/conferido manualmente/)).not.toBeNull();
  });

  it('mostra mensagem segura quando a API externa falha', async () => {
    consultar.mockResolvedValue({
      ok: false,
      erro: { codigo: 'API_EXTERNA', mensagem: 'frankfurter: timeout em /rates/latest' }
    });

    render(<CotacaoBar />);
    fireEvent.click(screen.getByRole('button', { name: 'Consultar cotação' }));

    await waitFor(() => expect(screen.getByRole('alert').textContent).not.toContain('/rates'));
  });
});
