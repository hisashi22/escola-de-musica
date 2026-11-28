import { ipcMain } from 'electron';
import { CANAIS, TODOS_OS_CANAIS } from '../../shared/canais';
import type { Resposta, UsuarioDTO } from '../../shared/tipos';

/**
 * Fundação: registra todos os canais declarados. Nesta etapa apenas `auth:sessao`
 * tem comportamento real; os demais respondem com erro explícito até a etapa 3.
 */
export function registrarHandlers(): void {
  ipcMain.handle(CANAIS.AUTH.SESSAO, (): Resposta<UsuarioDTO | null> => ({
    ok: true,
    dados: null
  }));

  for (const canal of TODOS_OS_CANAIS) {
    if (canal === CANAIS.AUTH.SESSAO) {
      continue;
    }

    ipcMain.handle(canal, (): Resposta<never> => ({
      ok: false,
      erro: {
        codigo: 'INTERNO',
        mensagem: `Canal ${canal} ainda não implementado nesta etapa.`
      }
    }));
  }
}
