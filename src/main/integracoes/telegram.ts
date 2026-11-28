import { z } from 'zod';
import type { ResultadoEnvioDTO } from '../../shared/tipos';
import { ErroDeDominio } from '../erros';
import type { ServicoMensageria } from './contratos';
import type { ClienteHttp } from './http';

const envioSchema = z
  .object({
    chatId: z.string().trim().min(1).max(64),
    texto: z.string().trim().min(1).max(4096),
    dryRun: z.boolean().optional()
  })
  .strict();

const respostaSchema = z.object({
  ok: z.literal(true),
  result: z.object({ message_id: z.number() })
});

export interface OpcoesAdaptadorMensageria {
  readonly baseUrl: string;
  readonly token: string;
  readonly timeoutMs: number;
  readonly dryRun: boolean;
  readonly cliente: ClienteHttp;
}

export function criarAdaptadorMensageria(opcoes: OpcoesAdaptadorMensageria): ServicoMensageria {
  return {
    nome: 'Telegram',
    async executar(entrada: {
      chatId: string;
      texto: string;
      dryRun?: boolean;
    }): Promise<ResultadoEnvioDTO> {
      const { chatId, texto, dryRun } = envioSchema.parse(entrada);

      if (dryRun ?? opcoes.dryRun) {
        return { status: 'dry_run' };
      }
      if (!opcoes.token) {
        throw new ErroDeDominio(
          'CONFIGURACAO',
          'TELEGRAM_BOT_TOKEN não configurado. Defina o token ou use LEMBRETE_DRY_RUN=true.'
        );
      }

      const resposta = await opcoes.cliente.executar({
        integracao: 'Telegram',
        url: `${opcoes.baseUrl}/bot${opcoes.token}/sendMessage`,
        metodo: 'POST',
        corpo: { chat_id: chatId, text: texto, disable_web_page_preview: true },
        timeoutMs: opcoes.timeoutMs
      });

      if (!respostaSchema.safeParse(resposta.corpo).success) {
        throw new ErroDeDominio(
          'API_EXTERNA',
          'Telegram recusou o envio. Confira se o aluno iniciou a conversa com o bot.'
        );
      }

      return { status: 'enviado' };
    }
  };
}
