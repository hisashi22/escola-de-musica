import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { carregarAmbiente } from '../src/main/config/ambiente';
import { logger } from '../src/main/seguranca/logger';

describe('configuração inicial', () => {
  it('usa caminho padrão do banco quando APP_DB_PATH não está definido', () => {
    const anterior = process.env.APP_DB_PATH;
    delete process.env.APP_DB_PATH;
    try {
      const ambiente = carregarAmbiente(path.join(process.cwd(), '.env-inexistente-para-teste'));
      expect(ambiente.APP_DB_PATH).toBe('./dados/escola.db');
      expect(ambiente.LEMBRETE_DRY_RUN).toBe(true);
    } finally {
      if (anterior === undefined) {
        delete process.env.APP_DB_PATH;
      } else {
        process.env.APP_DB_PATH = anterior;
      }
    }
  });
});

describe('logger', () => {
  it('mostra a mensagem de um Error em vez de {}', () => {
    const original = console.error;
    const chamadas: unknown[][] = [];
    console.error = (...argumentos: Parameters<typeof console.error>): void => {
      chamadas.push(argumentos);
    };
    try {
      logger.error('Falha na configuração inicial', new Error('Configuração inválida: APP_DB_PATH.'));
    } finally {
      console.error = original;
    }
    expect(JSON.stringify(chamadas[0]?.[1])).toContain('Configuração inválida: APP_DB_PATH.');
  });
});
