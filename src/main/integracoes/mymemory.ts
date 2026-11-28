import { z } from 'zod';
import { traduzirSchema } from '../../shared/schemas';
import type { TraducaoDTO, TraduzirInput } from '../../shared/tipos';
import { ErroDeDominio } from '../erros';
import type { ServicoTraducao } from './contratos';
import type { ClienteHttp } from './http';

const AVISO =
  'Tradução automática: confira com uma pessoa fluente antes de usar em material oficial.';

const respostaSchema = z.object({
  responseData: z.object({ translatedText: z.string() }),
  responseStatus: z.number(),
  quotaFinished: z.union([z.boolean(), z.string()]).optional(),
  matches: z
    .array(
      z.object({
        quality: z.union([z.number(), z.string()]).optional()
      })
    )
    .optional()
});

export interface OpcoesAdaptadorTraducao {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly emailContato: string;
  readonly cliente: ClienteHttp;
}

export function criarAdaptadorTraducao(opcoes: OpcoesAdaptadorTraducao): ServicoTraducao {
  return {
    nome: 'MyMemory',
    async executar(entrada: TraduzirInput): Promise<TraducaoDTO> {
      const dados = traduzirSchema.parse(entrada);
      const parametros = new URLSearchParams({
        q: dados.texto,
        langpair: `${dados.idiomaOrigem}|${dados.idiomaDestino}`,
        mt: '1'
      });
      if (opcoes.emailContato) {
        parametros.set('de', opcoes.emailContato);
      }

      const resposta = await opcoes.cliente.executar({
        integracao: 'MyMemory',
        url: `${opcoes.baseUrl}/get?${parametros.toString()}`,
        timeoutMs: opcoes.timeoutMs
      });

      const corpo = respostaSchema.safeParse(resposta.corpo);
      if (!corpo.success) {
        throw new ErroDeDominio('API_EXTERNA', 'MyMemory devolveu um formato inesperado.');
      }
      if (corpo.data.responseStatus !== 200) {
        throw new ErroDeDominio('API_EXTERNA', 'MyMemory recusou a tradução.');
      }

      const texto = corpo.data.responseData.translatedText.trim();
      const esgotouCota =
        corpo.data.quotaFinished === true ||
        corpo.data.quotaFinished === 'true' ||
        texto.toUpperCase().includes('MYMEMORY WARNING');
      if (esgotouCota) {
        throw new ErroDeDominio(
          'LIMITE_API',
          'Cota diária do MyMemory esgotada. Tente novamente amanhã ou informe e-mail de contato.'
        );
      }

      const qualidadeBruta = corpo.data.matches?.[0]?.quality;
      const qualidade = Number(qualidadeBruta);
      return {
        textoOriginal: dados.texto,
        textoTraduzido: texto,
        idiomaOrigem: dados.idiomaOrigem,
        idiomaDestino: dados.idiomaDestino,
        provedor: 'MyMemory',
        ...(qualidadeBruta !== undefined && Number.isFinite(qualidade) ? { confianca: qualidade } : {}),
        aviso: AVISO
      };
    }
  };
}
