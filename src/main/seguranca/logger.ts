const CHAVES_SENSIVEIS = new Set([
  'senha',
  'senha_hash',
  'password',
  'token',
  'telegram_bot_token',
  'chat_id',
  'telegram_chat_id',
  'email'
]);

/** Remove ou mascara valores sensíveis antes de qualquer saída em console/log. */
export function sanitizar(valor: unknown, chave?: string): unknown {
  if (chave && CHAVES_SENSIVEIS.has(chave.toLowerCase())) {
    return '[REDACTED]';
  }

  if (typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean') {
    return valor;
  }

  if (valor === null || valor === undefined) {
    return valor;
  }

  if (Array.isArray(valor)) {
    return valor.map((item) => sanitizar(item));
  }

  if (typeof valor === 'object') {
    const registro = valor as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(registro).map(([chaveFilha, valorFilho]) => [
        chaveFilha,
        sanitizar(valorFilho, chaveFilha)
      ])
    );
  }

  return '[NÃO SERIALIZÁVEL]';
}

/** `Error` não tem propriedades enumeráveis; sem isso o log mostrava `{}`. */
function detalhesErro(erro: unknown): unknown {
  if (erro instanceof Error) {
    return { nome: erro.name, mensagem: erro.message };
  }
  return sanitizar(erro);
}

export const logger = {
  info(mensagem: string, contexto: Record<string, unknown> = {}): void {
    console.log(`[INFO] ${mensagem}`, sanitizar(contexto));
  },
  warn(mensagem: string, contexto: Record<string, unknown> = {}): void {
    console.warn(`[WARN] ${mensagem}`, sanitizar(contexto));
  },
  error(mensagem: string, erro?: unknown, contexto: Record<string, unknown> = {}): void {
    console.error(`[ERROR] ${mensagem}`, {
      ...(sanitizar(contexto) as Record<string, unknown>),
      ...(erro === undefined ? {} : { erro: detalhesErro(erro) })
    });
  }
};
