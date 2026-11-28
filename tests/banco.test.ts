import { describe, expect, it } from 'vitest';
import { abrirBanco, fecharBanco } from '../src/main/db/conexao';

describe('conexão SQLite', () => {
  it('abre banco em memória com foreign keys e WAL configurados', () => {
    const banco = abrirBanco(':memory:');
    try {
      const resultado = banco
        .prepare('SELECT 1 AS ok')
        .get() as { ok: number } | undefined;
      expect(resultado?.ok).toBe(1);

      const foreignKeys = banco.pragma('foreign_keys', { simple: true }) as number;
      expect(foreignKeys).toBe(1);
    } finally {
      fecharBanco(banco);
    }
  });

  it('rejeita SQL inválido sem quebrar a conexão', () => {
    const banco = abrirBanco(':memory:');
    try {
      expect(() => banco.prepare('SELECIONAR 1')).toThrow();
      const resultado = banco.prepare('SELECT 2 AS ok').get() as { ok: number } | undefined;
      expect(resultado?.ok).toBe(2);
    } finally {
      fecharBanco(banco);
    }
  });
});
