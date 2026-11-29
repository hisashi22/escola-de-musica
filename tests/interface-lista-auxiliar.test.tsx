// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useLista } from '../src/renderer/hooks/useLista';

describe('listas auxiliares de selects', () => {
  it('carrega itens uma vez e expõe estado pronto', async () => {
    const carregar = vi.fn(async () => ({ ok: true, dados: [{ id: 1, nome: 'Anna' }] }) as const);
    const { result } = renderHook(() => useLista(carregar));

    await waitFor(() => expect(result.current.estado).toBe('pronto'));
    expect(result.current.itens).toEqual([{ id: 1, nome: 'Anna' }]);
    expect(carregar).toHaveBeenCalledOnce();
  });

  it('mantém mensagem segura em caso de falha', async () => {
    const carregar = vi.fn(async () => ({
      ok: false,
      erro: { codigo: 'NAO_AUTORIZADO', mensagem: 'perfil professor em /src/main' }
    }) as const);
    const { result } = renderHook(() => useLista(carregar));

    await waitFor(() => expect(result.current.estado).toBe('erro'));
    expect(result.current.erro?.codigo).toBe('NAO_AUTORIZADO');
    expect(result.current.itens).toEqual([]);
  });
});
