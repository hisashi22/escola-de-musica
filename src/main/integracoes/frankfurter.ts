import { z } from 'zod';
import { consultarCotacaoSchema } from '../../shared/schemas';
import type { CotacaoDTO } from '../../shared/tipos';
import { ErroDeDominio } from '../erros';
import type { ServicoCotacao } from './contratos';
import type { ClienteHttp } from './http';

const respostaSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida'),
  base: z.literal('USD'),
  quote: z.literal('BRL'),
  rate: z.number().positive().finite()
});

interface EntradaCache {
  readonly dados: CotacaoDTO;
  readonly expiraEm: number;
}

export interface OpcoesAdaptadorCotacao {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly cliente: ClienteHttp;
  readonly agoraMs?: () => number;
  readonly cacheMs?: number;
}

export function criarAdaptadorCotacao(opcoes: OpcoesAdaptadorCotacao): ServicoCotacao {
  const cache = new Map<string, EntradaCache>();
  const agoraMs = opcoes.agoraMs ?? Date.now;
  const cacheMs = opcoes.cacheMs ?? 60 * 60 * 1000;

  return {
    nome: 'Frankfurter',
    async executar(entrada): Promise<CotacaoDTO> {
      consultarCotacaoSchema.parse(entrada);
      const chave = 'usd-brl';
      const agora = agoraMs();
      const emCache = cache.get(chave);
      if (emCache && emCache.expiraEm > agora) {
        return emCache.dados;
      }

      const resposta = await opcoes.cliente.executar({
        integracao: 'Frankfurter',
        url: `${opcoes.baseUrl}/rate/usd/brl`,
        timeoutMs: opcoes.timeoutMs
      });

      const corpo = respostaSchema.safeParse(resposta.corpo);
      if (!corpo.success) {
        throw new ErroDeDominio('API_EXTERNA', 'Frankfurter devolveu uma cotação inválida.');
      }

      const dados: CotacaoDTO = {
        moedaOrigem: 'USD',
        moedaDestino: 'BRL',
        taxaMicros: Math.round(corpo.data.rate * 1_000_000),
        data: corpo.data.date,
        fonte: 'frankfurter'
      };
      cache.set(chave, { dados, expiraEm: agora + cacheMs });
      return dados;
    }
  };
}
