import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

const ambienteSchema = z.object({
  APP_DB_PATH: z.string().min(1, 'APP_DB_PATH é obrigatório').default('./dados/escola.db'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(8).max(16).default(12),
  LOG_NIVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  VIACEP_BASE_URL: z.string().url().default('https://viacep.com.br/ws'),
  VIACEP_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),

  COTACAO_BASE_URL: z.string().url().default('https://api.frankfurter.dev/v2'),
  COTACAO_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  COTACAO_CACHE_MINUTOS: z.coerce.number().int().positive().default(60),

  TRADUCAO_BASE_URL: z.string().url().default('https://api.mymemory.translated.net'),
  TRADUCAO_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  TRADUCAO_EMAIL_CONTATO: z.string().trim().default(''),

  MENSAGEM_PROVIDER: z.enum(['telegram']).default('telegram'),
  TELEGRAM_BOT_TOKEN: z.string().default(''),
  TELEGRAM_BASE_URL: z.string().url().default('https://api.telegram.org'),
  MENSAGEM_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  LEMBRETE_DRY_RUN: z
    .enum(['true', 'false'])
    .default('true')
    .transform((valor) => valor === 'true'),
  LEMBRETE_INTERVALO_MINUTOS: z.coerce.number().int().positive().default(10),
  LEMBRETE_MAX_TENTATIVAS: z.coerce.number().int().positive().default(2)
});

export type Ambiente = z.infer<typeof ambienteSchema>;

export function carregarAmbiente(caminhoDoEnv = path.resolve(process.cwd(), '.env')): Ambiente {
  if (fs.existsSync(caminhoDoEnv)) {
    dotenv.config({ path: caminhoDoEnv });
  }

  const resultado = ambienteSchema.safeParse(process.env);

  if (!resultado.success) {
    const campos = resultado.error.issues
      .map((issue) => issue.path.join('.') || 'raiz')
      .filter((campo, indice, lista) => lista.indexOf(campo) === indice)
      .join(', ');
    throw new Error(
      `Configuração inválida ou ausente: ${campos}. Copie .env.example para .env e preencha os valores obrigatórios.`
    );
  }

  return resultado.data;
}
