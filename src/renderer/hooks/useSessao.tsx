import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Perfil, UsuarioDTO } from '../../shared/tipos';
import { podeRealizar, type AcaoUi } from '../lib/permissoesUi';

interface ContextoSessao {
  usuario: UsuarioDTO | undefined;
  perfil: Perfil | undefined;
  definirUsuario: (usuario: UsuarioDTO | undefined) => void;
  pode: (acao: AcaoUi) => boolean;
}

const Contexto = createContext<ContextoSessao | undefined>(undefined);

export function ProvedorSessao({ children }: { children: ReactNode }): React.JSX.Element {
  const [usuario, definirUsuario] = useState<UsuarioDTO | undefined>(undefined);
  const valor = useMemo<ContextoSessao>(
    () => ({
      usuario,
      perfil: usuario?.perfil,
      definirUsuario,
      pode: (acao) => podeRealizar(usuario?.perfil, acao)
    }),
    [usuario]
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): ContextoSessao {
  const contexto = useContext(Contexto);
  if (!contexto) {
    throw new Error('useSessao precisa estar dentro de ProvedorSessao.');
  }
  return contexto;
}
