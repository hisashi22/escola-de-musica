import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export type Conexao = Database.Database;

export function abrirBanco(caminho: string): Conexao {
  const emMemoria = caminho === ':memory:';
  const caminhoAbsoluto = emMemoria ? caminho : path.resolve(caminho);

  if (!emMemoria) {
    fs.mkdirSync(path.dirname(caminhoAbsoluto), { recursive: true });
  }

  const banco = new Database(caminhoAbsoluto);
  banco.pragma('journal_mode = WAL');
  banco.pragma('foreign_keys = ON');
  banco.pragma('busy_timeout = 5000');
  return banco;
}

export function fecharBanco(banco: Conexao): void {
  if (banco.open) {
    banco.close();
  }
}
