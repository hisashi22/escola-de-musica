import { ZodError } from 'zod';
import type { CodigoErro, ErroApp, Resposta } from '../shared/tipos';
import { logger } from './seguranca/logger';

/** Erro de domínio: seguro para atravessar a camada IPC como `ErroApp`. */
export class ErroDeDominio extends Error {
  constructor(
    readonly codigo: CodigoErro,
    mensagem: string,
    readonly detalhes?: Record<string, unknown>
  ) {
    super(mensagem);
    this.name = 'ErroDeDominio';
  }
}

export function erroValidacao(mensagem: string, detalhes?: Record<string, unknown>): ErroDeDominio {
  return new ErroDeDominio('VALIDATION_ERROR', mensagem, detalhes);
}

export function erroNaoEncontrado(entidade: string): ErroDeDominio {
  return new ErroDeDominio('NAO_ENCONTRADO', `${entidade} não encontrado(a).`);
}

export function erroConflito(mensagem: string): ErroDeDominio {
  return new ErroDeDominio('CONFLITO', mensagem);
}

function codigoSqlite(erro: unknown): string | undefined {
  if (typeof erro !== 'object' || erro === null || !('code' in erro)) {
    return undefined;
  }
  const valor: unknown = (erro as { code: unknown }).code;
  return typeof valor === 'string' ? valor : undefined;
}

function detalhesZod(erro: ZodError): Record<string, string> {
  const detalhes: Record<string, string> = {};
  for (const issue of erro.issues) {
    const campo = issue.path.map((parte) => String(parte)).join('.') || 'raiz';
    if (!(campo in detalhes)) {
      detalhes[campo] = issue.message;
    }
  }
  return detalhes;
}

/** Converte qualquer falha em `ErroApp`, sem vazar SQL ou stack para o renderer. */
export function paraErroApp(erro: unknown): ErroApp {
  if (erro instanceof ErroDeDominio) {
    return {
      codigo: erro.codigo,
      mensagem: erro.message,
      ...(erro.detalhes ? { detalhes: erro.detalhes } : {})
    };
  }

  if (erro instanceof ZodError) {
    return {
      codigo: 'VALIDATION_ERROR',
      mensagem: 'Payload inválido.',
      detalhes: detalhesZod(erro)
    };
  }

  const codigo = codigoSqlite(erro);
  if (codigo?.startsWith('SQLITE_CONSTRAINT')) {
    if (codigo.includes('FOREIGNKEY')) {
      return {
        codigo: 'CONFLITO',
        mensagem: 'Existem registros relacionados que impedem esta operação.'
      };
    }
    return { codigo: 'CONFLITO', mensagem: 'Registro duplicado ou dados inconsistentes.' };
  }

  logger.error('Erro não tratado em handler IPC', erro);
  return {
    codigo: 'INTERNO',
    mensagem: 'Falha interna. Tente novamente; se persistir, procure o administrador.'
  };
}

/** Envolve handlers síncronos no formato `Resposta<T>` usado pelo preload. */
export function responder<T>(executar: () => T): Resposta<T> {
  try {
    return { ok: true, dados: executar() };
  } catch (erro: unknown) {
    return { ok: false, erro: paraErroApp(erro) };
  }
}

/** Mesmo contrato para os handlers que chamam APIs externas. */
export async function responderAsync<T>(executar: () => Promise<T>): Promise<Resposta<T>> {
  try {
    return { ok: true, dados: await executar() };
  } catch (erro: unknown) {
    return { ok: false, erro: paraErroApp(erro) };
  }
}
