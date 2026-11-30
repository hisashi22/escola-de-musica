import sql001 from './migrations/001_init.sql?raw';
import sql002 from './migrations/002_seed_instrumentos_estudo.sql?raw';
import sql003 from './migrations/003_cancelamento_estorno.sql?raw';
import type { Conexao } from './conexao';
import { logger } from '../seguranca/logger';

export interface Migration {
  readonly versao: number;
  readonly nome: string;
  readonly sql: string;
}

/** Ordem é a ordem de aplicação. Nunca reordenar migrations já publicadas. */
const MIGRATIONS: readonly Migration[] = [
  { versao: 1, nome: '001_init', sql: sql001 },
  { versao: 2, nome: '002_seed_instrumentos_estudo', sql: sql002 },
  { versao: 3, nome: '003_cancelamento_estorno', sql: sql003 }
];

export class Migrador {
  constructor(private readonly banco: Conexao) {}

  aplicar(): number {
    this.garantirTabelaDeControle();

    const aplicadas = this.versoesAplicadas();
    let quantidade = 0;

    for (const migration of MIGRATIONS) {
      if (aplicadas.has(migration.versao)) {
        continue;
      }

      const executar = this.banco.transaction(() => {
        this.banco.exec(migration.sql);
        this.banco
          .prepare('INSERT INTO _migrations (versao, nome) VALUES (?, ?)')
          .run(migration.versao, migration.nome);
      });

      executar();
      quantidade += 1;
      logger.info('Migration aplicada', { versao: migration.versao, nome: migration.nome });
    }

    return quantidade;
  }

  versoesAplicadas(): Set<number> {
    const linhas = this.banco
      .prepare('SELECT versao FROM _migrations ORDER BY versao')
      .all() as Array<{ versao: number }>;
    return new Set(linhas.map((linha) => linha.versao));
  }

  private garantirTabelaDeControle(): void {
    this.banco.exec(`
      CREATE TABLE IF NOT EXISTS _migrations (
        versao INTEGER PRIMARY KEY,
        nome TEXT NOT NULL,
        aplicada_em TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `);
  }
}
