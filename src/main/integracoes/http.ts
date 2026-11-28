import { ErroDeDominio } from '../erros';
import { logger } from '../seguranca/logger';

export interface RespostaHttp {
  readonly status: number;
  readonly corpo: unknown;
}

export interface RespostaHttpBruta {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: { get(nome: string): string | null };
  json(): Promise<unknown>;
}

export type FuncaoFetch = (url: string, init: RequestInit) => Promise<RespostaHttpBruta>;
export type FuncaoEsperar = (ms: number) => Promise<void>;

export interface OpcoesHttp {
  readonly integracao: string;
  readonly url: string;
  readonly metodo?: 'GET' | 'POST';
  readonly corpo?: Record<string, unknown>;
  readonly timeoutMs: number;
  readonly tentativas?: number;
}

export interface OpcoesClienteHttp {
  readonly fetchImpl?: FuncaoFetch;
  readonly esperar?: FuncaoEsperar;
  readonly agoraMs?: () => number;
}

const BACKOFF_MS = [200, 400] as const;

/** Remove query e token da URL antes de qualquer log. */
export function urlSegura(url: string): string {
  try {
    const endereco = new URL(url);
    endereco.search = '';
    return endereco.toString().replace(/\/bot[^/]+/, '/bot[REDACTED]');
  } catch {
    return '[URL INVÁLIDA]';
  }
}

function eTimeout(erro: unknown): boolean {
  return (
    erro instanceof Error &&
    (erro.name === 'AbortError' || erro.name === 'TimeoutError')
  );
}

/**
 * Política HTTP comum: timeout por AbortController, até 3 tentativas em
 * rede/5xx/429, backoff curto e nenhum retry em 4xx (exceto 429).
 */
export class ClienteHttp {
  private readonly fetchImpl: FuncaoFetch;
  private readonly esperar: FuncaoEsperar;
  private readonly agoraMs: () => number;

  constructor(opcoes: OpcoesClienteHttp = {}) {
    this.fetchImpl =
      opcoes.fetchImpl ??
      ((url, init) => fetch(url, init) as unknown as Promise<RespostaHttpBruta>);
    this.esperar =
      opcoes.esperar ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
    this.agoraMs = opcoes.agoraMs ?? Date.now;
  }

  async executar(opcoes: OpcoesHttp): Promise<RespostaHttp> {
    const total = opcoes.tentativas ?? 3;
    const metodo = opcoes.metodo ?? 'GET';
    const segura = urlSegura(opcoes.url);

    for (let tentativa = 1; tentativa <= total; tentativa += 1) {
      const inicio = this.agoraMs();
      let resposta: RespostaHttpBruta;

      try {
        const controle = new AbortController();
        const temporizador = setTimeout(() => controle.abort(), opcoes.timeoutMs);
        try {
          resposta = await this.fetchImpl(opcoes.url, {
            method: metodo,
            headers:
              opcoes.corpo === undefined
                ? { Accept: 'application/json' }
                : { 'Content-Type': 'application/json', Accept: 'application/json' },
            ...(opcoes.corpo === undefined ? {} : { body: JSON.stringify(opcoes.corpo) }),
            signal: controle.signal
          });
        } finally {
          clearTimeout(temporizador);
        }
      } catch (erro: unknown) {
        if (eTimeout(erro)) {
          logger.warn('Integração HTTP excedeu o timeout', {
            integracao: opcoes.integracao,
            url: segura,
            tentativa
          });
          throw new ErroDeDominio('TIMEOUT', `Tempo esgotado ao consultar ${opcoes.integracao}.`);
        }
        if (tentativa < total) {
          await this.esperar(BACKOFF_MS[tentativa - 1] ?? 400);
          continue;
        }
        logger.warn('Integração HTTP sem rede', { integracao: opcoes.integracao, url: segura });
        throw new ErroDeDominio(
          'API_EXTERNA',
          `Não foi possível consultar ${opcoes.integracao}. Verifique a conexão.`
        );
      }

      logger.info('Integração HTTP', {
        integracao: opcoes.integracao,
        metodo,
        url: segura,
        status: resposta.status,
        duracaoMs: this.agoraMs() - inicio,
        tentativa
      });

      if (resposta.status === 429) {
        const bruto = Number(resposta.headers.get('retry-after'));
        if (Number.isFinite(bruto) && bruto > 0 && tentativa < total) {
          await this.esperar(Math.min(bruto * 1000, 5000));
          continue;
        }
        throw new ErroDeDominio(
          'LIMITE_API',
          `${opcoes.integracao} atingiu o limite de requisições. Tente novamente mais tarde.`
        );
      }

      if (resposta.status >= 500) {
        if (tentativa < total) {
          await this.esperar(BACKOFF_MS[tentativa - 1] ?? 400);
          continue;
        }
        throw new ErroDeDominio('API_EXTERNA', `${opcoes.integracao} indisponível no momento.`);
      }

      if (!resposta.ok) {
        throw new ErroDeDominio(
          'API_EXTERNA',
          `${opcoes.integracao} rejeitou a consulta (HTTP ${resposta.status}).`
        );
      }

      try {
        return { status: resposta.status, corpo: await resposta.json() };
      } catch {
        throw new ErroDeDominio('API_EXTERNA', `${opcoes.integracao} devolveu JSON inválido.`);
      }
    }

    throw new ErroDeDominio('API_EXTERNA', `${opcoes.integracao} não respondeu.`);
  }
}
