import { z } from 'zod';
import { consultarCepSchema } from '../../shared/schemas';
import type { EnderecoDTO } from '../../shared/tipos';
import { ErroDeDominio } from '../erros';
import type { ServicoCep } from './contratos';
import type { ClienteHttp } from './http';

const respostaSchema = z.object({
  cep: z.string().optional(),
  logradouro: z.string(),
  complemento: z.string().optional(),
  bairro: z.string(),
  localidade: z.string(),
  uf: z.string(),
  erro: z.union([z.boolean(), z.string()]).optional()
});

interface EntradaCache {
  readonly dados: EnderecoDTO;
  readonly expiraEm: number;
}

export interface OpcoesAdaptadorCep {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly cliente: ClienteHttp;
  readonly agoraMs?: () => number;
  readonly cacheMs?: number;
}

export function criarAdaptadorCep(opcoes: OpcoesAdaptadorCep): ServicoCep {
  const cache = new Map<string, EntradaCache>();
  const agoraMs = opcoes.agoraMs ?? Date.now;
  const cacheMs = opcoes.cacheMs ?? 24 * 60 * 60 * 1000;

  return {
    nome: 'ViaCEP',
    async executar(entrada: { cep: string }): Promise<EnderecoDTO> {
      const { cep } = consultarCepSchema.parse(entrada);
      const agora = agoraMs();
      const emCache = cache.get(cep);
      if (emCache && emCache.expiraEm > agora) {
        return emCache.dados;
      }

      const url = `${opcoes.baseUrl}/${cep}/json/`;
      const resposta = await opcoes.cliente.executar({
        integracao: 'ViaCEP',
        url,
        timeoutMs: opcoes.timeoutMs
      });

      // ViaCEP devolve só `{ erro: true }` quando não acha: checar antes do zod.
      const bruto: unknown = resposta.corpo;
      if (typeof bruto === 'object' && bruto !== null && 'erro' in bruto) {
        const valor: unknown = (bruto as { erro: unknown }).erro;
        if (valor === true || valor === 'true') {
          throw new ErroDeDominio('API_EXTERNA', 'CEP não encontrado.');
        }
      }

      const corpo = respostaSchema.safeParse(resposta.corpo);
      if (!corpo.success) {
        throw new ErroDeDominio('API_EXTERNA', 'ViaCEP devolveu um formato inesperado.');
      }

      const complemento = corpo.data.complemento?.trim();
      const dados: EnderecoDTO = {
        cep: (corpo.data.cep ?? cep).replace(/\D/g, ''),
        logradouro: corpo.data.logradouro,
        ...(complemento ? { complemento } : {}),
        bairro: corpo.data.bairro,
        cidade: corpo.data.localidade,
        uf: corpo.data.uf
      };

      cache.set(cep, { dados, expiraEm: agora + cacheMs });
      return dados;
    }
  };
}
