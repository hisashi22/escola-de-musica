import type { Ambiente } from '../config/ambiente';
import { ErroDeDominio } from '../erros';
import type { Relogio } from '../services/relogio';
import type { Integracoes } from './contratos';
import { criarAdaptadorCotacao } from './frankfurter';
import { ClienteHttp, type FuncaoEsperar, type FuncaoFetch } from './http';
import { criarAdaptadorTraducao } from './mymemory';
import { criarAdaptadorMensageria } from './telegram';
import { criarAdaptadorCep } from './viacep';

export interface OpcoesIntegracoes {
  readonly fetchImpl?: FuncaoFetch;
  readonly esperar?: FuncaoEsperar;
}

function indisponivel(nome: string): never {
  throw new ErroDeDominio(
    'CONFIGURACAO',
    `Integração ${nome} não configurada. Informe as variáveis de ambiente ou injete um adaptador.`
  );
}

/** Default fail-closed para testes/processos sem adaptadores reais. */
export const integracoesNaoConfiguradas: Integracoes = {
  cep: { nome: 'ViaCEP', executar: () => indisponivel('ViaCEP') },
  cotacao: { nome: 'Frankfurter', executar: () => indisponivel('Frankfurter') },
  traducao: { nome: 'MyMemory', executar: () => indisponivel('MyMemory') },
  mensageria: { nome: 'Telegram', executar: () => indisponivel('Telegram') }
};

/** Único ponto onde configuração vira adaptadores concretos. */
export function criarIntegracoes(
  ambiente: Ambiente,
  relogio: Relogio,
  opcoes: OpcoesIntegracoes = {}
): Integracoes {
  const cliente = new ClienteHttp({
    fetchImpl: opcoes.fetchImpl,
    esperar: opcoes.esperar
  });
  const agoraMs = () => Date.parse(relogio.agoraIso());

  return {
    cep: criarAdaptadorCep({
      baseUrl: ambiente.VIACEP_BASE_URL,
      timeoutMs: ambiente.VIACEP_TIMEOUT_MS,
      cliente,
      agoraMs
    }),
    cotacao: criarAdaptadorCotacao({
      baseUrl: ambiente.COTACAO_BASE_URL,
      timeoutMs: ambiente.COTACAO_TIMEOUT_MS,
      cacheMs: ambiente.COTACAO_CACHE_MINUTOS * 60 * 1000,
      cliente,
      agoraMs
    }),
    traducao: criarAdaptadorTraducao({
      baseUrl: ambiente.TRADUCAO_BASE_URL,
      timeoutMs: ambiente.TRADUCAO_TIMEOUT_MS,
      emailContato: ambiente.TRADUCAO_EMAIL_CONTATO,
      cliente
    }),
    mensageria: criarAdaptadorMensageria({
      baseUrl: ambiente.TELEGRAM_BASE_URL,
      token: ambiente.TELEGRAM_BOT_TOKEN,
      timeoutMs: ambiente.MENSAGEM_TIMEOUT_MS,
      dryRun: ambiente.LEMBRETE_DRY_RUN,
      cliente
    })
  };
}
