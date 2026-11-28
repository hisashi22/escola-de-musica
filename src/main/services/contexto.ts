import type { Repositorios } from '../repositorios';
import type { Relogio } from './relogio';
import { relogioDoSistema } from './relogio';

export interface ContextoServicos {
  readonly repositorios: Repositorios;
  readonly relogio: Relogio;
  readonly bcryptRounds: number;
}

export interface OpcoesServicos {
  readonly relogio?: Relogio;
  readonly bcryptRounds?: number;
}

export function criarContexto(
  repositorios: Repositorios,
  opcoes: OpcoesServicos
): ContextoServicos {
  return {
    repositorios,
    relogio: opcoes.relogio ?? relogioDoSistema,
    bcryptRounds: opcoes.bcryptRounds ?? 12
  };
}
