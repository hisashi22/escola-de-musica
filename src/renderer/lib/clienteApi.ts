/**
 * Único ponto da interface que referencia `window.api`.
 * O contrato e os canais pertencem ao preload/main (docs/contratos-ipc.md).
 */

import type { ApiRenderer } from '../../shared/tipos';

function obterApi(): ApiRenderer {
  if (typeof window === 'undefined' || !window.api) {
    throw new Error('A ponte IPC não está disponível nesta janela.');
  }
  return window.api;
}

export const api: ApiRenderer = obterApi();
