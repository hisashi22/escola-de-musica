import type { Integracoes } from '../integracoes/contratos';
import type { Repositorios } from '../repositorios';
import type { Relogio } from './relogio';
import { relogioDoSistema } from './relogio';

export interface ContextoServicos {
  readonly repositorios: Repositorios;
  readonly relogio: Relogio;
  readonly bcryptRounds: number;
  readonly integracoes: Integracoes;
  readonly maxTentativasLembrete: number;
  readonly dryRunLembrete: boolean;
}

export interface OpcoesServicos {
  readonly relogio?: Relogio;
  readonly bcryptRounds?: number;
  readonly integracoes?: Integracoes;
  readonly maxTentativasLembrete?: number;
  readonly dryRunLembrete?: boolean;
}

export function criarContexto(
  repositorios: Repositorios,
  opcoes: OpcoesServicos,
  integracoesPadrao: Integracoes
): ContextoServicos {
  return {
    repositorios,
    relogio: opcoes.relogio ?? relogioDoSistema,
    bcryptRounds: opcoes.bcryptRounds ?? 12,
    integracoes: opcoes.integracoes ?? integracoesPadrao,
    maxTentativasLembrete: opcoes.maxTentativasLembrete ?? 2,
    dryRunLembrete: opcoes.dryRunLembrete ?? true
  };
}
