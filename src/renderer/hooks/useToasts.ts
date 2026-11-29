import { useCallback, useEffect, useRef, useState } from 'react';

export type ToastTipo = 'sucesso' | 'erro' | 'aviso';

export interface ToastItem {
  id: string;
  tipo: ToastTipo;
  mensagem: string;
}

const TEMPO_VISIVEL_MS = 5000;

export interface UseToastsRetorno {
  itens: readonly ToastItem[];
  adicionar: (tipo: ToastTipo, mensagem: string) => void;
  fechar: (id: string) => void;
}

export function useToasts(): UseToastsRetorno {
  const [itens, setItens] = useState<ToastItem[]>([]);
  const timers = useRef<number[]>([]);
  const sequencia = useRef(0);

  const fechar = useCallback((id: string) => {
    setItens((anteriores) => anteriores.filter((item) => item.id !== id));
  }, []);

  const adicionar = useCallback(
    (tipo: ToastTipo, mensagem: string) => {
      sequencia.current += 1;
      const id = `toast-${sequencia.current}`;
      setItens((anteriores) => [...anteriores, { id, tipo, mensagem }]);
      const timer = window.setTimeout(() => fechar(id), TEMPO_VISIVEL_MS);
      timers.current.push(timer);
    },
    [fechar]
  );

  useEffect(
    () => () => {
      for (const timer of timers.current) {
        window.clearTimeout(timer);
      }
    },
    []
  );

  return { itens, adicionar, fechar };
}
