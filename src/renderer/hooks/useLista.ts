import { useEffect, useState } from 'react';
import type { ErroApp, Resposta } from '../../shared/tipos';

export interface UseListaRetorno<T> {
  itens: T[];
  estado: 'carregando' | 'pronto' | 'erro';
  erro?: ErroApp;
  recarregar: () => Promise<void>;
}

/** Carrega listas de apoio para selects. A função fornecida deve ser estável (const de módulo). */
export function useLista<T>(carregar: () => Promise<Resposta<T[]>>): UseListaRetorno<T> {
  const [itens, setItens] = useState<T[]>([]);
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>('carregando');
  const [erro, setErro] = useState<ErroApp | undefined>(undefined);

  async function recarregar(): Promise<void> {
    setEstado('carregando');
    setErro(undefined);
    const resposta = await carregar();
    if (resposta.ok) {
      setItens(resposta.dados);
      setEstado('pronto');
    } else {
      setErro(resposta.erro);
      setEstado('erro');
    }
  }

  useEffect(() => {
    void recarregar();
    // `carregar` é uma referência estável fornecida pelo chamador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregar]);

  return { itens, estado, erro, recarregar };
}
