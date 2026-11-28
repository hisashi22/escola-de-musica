/** Schemas zod compartilhados. Fonte da verdade para validação no main. */
import { z } from 'zod';

const SENHAS_FRACAS = new Set([
  '123456789012',
  'senha123456',
  'password123',
  'qwerty123456',
  'escola123456'
]);

export const idSchema = z.number().int().positive();

export const cepSchema = z
  .string()
  .trim()
  .transform((valor) => valor.replace(/\D/g, ''))
  .pipe(z.string().regex(/^\d{8}$/, 'CEP deve conter exatamente 8 dígitos'));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('E-mail inválido')
  .max(254);

export const senhaSchema = z
  .string()
  .min(12, 'Senha deve ter no mínimo 12 caracteres')
  .regex(/[A-Za-z]/, 'Senha deve conter ao menos uma letra')
  .regex(/[0-9]/, 'Senha deve conter ao menos um dígito')
  .refine((valor) => !SENHAS_FRACAS.has(valor.toLowerCase()), 'Senha muito comum');

export const dataIsoSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar em YYYY-MM-DD');
export const competenciaSchema = z.string().regex(/^\d{4}-\d{2}$/, 'Competência deve estar em YYYY-MM');
export const horaSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário deve estar em HH:MM');
export const ufSchema = z.string().regex(/^[A-Z]{2}$/, 'UF deve ter 2 letras maiúsculas');

export const loginSchema = z
  .object({ email: emailSchema, senha: z.string().min(1) })
  .strict();

export const consultarCepSchema = z.object({ cep: cepSchema }).strict();

export const consultarCotacaoSchema = z
  .object({
    moedaOrigem: z.literal('USD'),
    moedaDestino: z.literal('BRL')
  })
  .strict();

export const idiomaSchema = z.enum(['pt', 'en', 'es']);

export const traduzirSchema = z
  .object({
    texto: z.string().trim().min(1).max(450, 'Texto muito longo para a API de tradução'),
    idiomaOrigem: idiomaSchema,
    idiomaDestino: idiomaSchema
  })
  .strict()
  .refine((valor) => valor.idiomaOrigem !== valor.idiomaDestino, {
    message: 'Idioma de origem e destino devem ser diferentes',
    path: ['idiomaDestino']
  });

export const perfilSchema = z.enum(['admin', 'professor', 'recepcionista']);
export const statusAulaSchema = z.enum(['agendada', 'realizada', 'reposicao', 'cancelada']);
export const statusMensalidadeSchema = z.enum(['aberta', 'paga', 'atrasada', 'cancelada']);
export const metodoPagamentoSchema = z.enum(['pix', 'dinheiro', 'cartao', 'boleto', 'outro']);
export const estadoInstrumentoSchema = z.enum(['otimo', 'bom', 'regular', 'danificado']);
export const tipoInstrumentoSchema = z.enum(['cordas', 'teclas', 'sopro', 'percussao', 'outro']);
export const tipoTurmaSchema = z.enum(['individual', 'grupo']);
