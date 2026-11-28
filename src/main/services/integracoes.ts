import {
  consultarCepSchema,
  consultarCotacaoSchema,
  traduzirSchema
} from '../../shared/schemas';
import type { CotacaoDTO, EnderecoDTO, TraducaoDTO } from '../../shared/tipos';
import type { Integracoes } from '../integracoes/contratos';

/**
 * Fronteira de validação das integrações. Os adaptadores também validam,
 * mas o service garante a decisão 25 mesmo se um adaptador novo esquecer.
 */
export class ServicoIntegracoes {
  constructor(private readonly integracoes: Integracoes) {}

  consultarCep(entrada: unknown): Promise<EnderecoDTO> {
    return this.integracoes.cep.executar(consultarCepSchema.parse(entrada));
  }

  consultarCotacao(entrada: unknown): Promise<CotacaoDTO> {
    return this.integracoes.cotacao.executar(consultarCotacaoSchema.parse(entrada));
  }

  traduzir(entrada: unknown): Promise<TraducaoDTO> {
    return this.integracoes.traducao.executar(traduzirSchema.parse(entrada));
  }
}
