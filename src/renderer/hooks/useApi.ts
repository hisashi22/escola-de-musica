import { useCallback, useState } from 'react';
import type { ErroApp, Resposta } from '../../shared/tipos';

export type EstadoApi<T> =
  | { estado: 'idle' }
  | { estado: 'carregando' }
  | { estado: 'pronto'; dados: T }
  | { estado: 'erro'; erro: ErroApp };

export interface UseApiRetorno<T> {
  estado: EstadoApi<T>;
  executar: () => Promise<void>;
  redefinir: () => void;
}

const ERRO_INESPERADO: ErroApp = {
  codigo: 'INTERNO',
  mensagem: 'Não foi possível concluir a operação.'
};

/**
 * Executa uma operação do cliente IPC tipado e normaliza os quatro estados
 * exigidos pela interface: carregando, vazio (tratado pela tela), erro e sucesso.
 */
export function useApi<T>(operacao: () => Promise<Resposta<T>>): UseApiRetorno<T> {
  const [estado, setEstado] = useState<EstadoApi<T>>({ estado: 'idle' });

  const executar = useCallback(async () => {
    setEstado({ estado: 'carregando' });
    try {
      const resposta = await operacao();
      if (resposta.ok) {
        setEstado({ estado: 'pronto', dados: resposta.dados });
      } else {
        setEstado({ estado: 'erro', erro: resposta.erro });
      }
    } catch {
      setEstado({ estado: 'erro', erro: ERRO_INESPERADO });
    }
  }, [operacao]);

  const redefinir = useCallback(() => setEstado({ estado: 'idle' }), []);

  return { estado, executar, redefinir };
}
