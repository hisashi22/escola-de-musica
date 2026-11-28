import type {
  CotacaoDTO,
  EnderecoDTO,
  ResultadoEnvioDTO,
  TraducaoDTO,
  TraduzirInput
} from '../../shared/tipos';

/** Contrato comum: services recebem a interface, nunca a classe concreta. */
export interface IntegracaoAdapter<TEntrada, TSaida> {
  readonly nome: string;
  executar(entrada: TEntrada): Promise<TSaida>;
}

export interface ServicoCep extends IntegracaoAdapter<{ cep: string }, EnderecoDTO> {}
export interface ServicoCotacao
  extends IntegracaoAdapter<{ moedaOrigem: 'USD'; moedaDestino: 'BRL' }, CotacaoDTO> {}
export interface ServicoTraducao extends IntegracaoAdapter<TraduzirInput, TraducaoDTO> {}
export interface ServicoMensageria
  extends IntegracaoAdapter<
    { chatId: string; texto: string; dryRun?: boolean },
    ResultadoEnvioDTO
  > {}

export interface Integracoes {
  readonly cep: ServicoCep;
  readonly cotacao: ServicoCotacao;
  readonly traducao: ServicoTraducao;
  readonly mensageria: ServicoMensageria;
}
