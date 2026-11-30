import { describe, expect, it } from 'vitest';
import { abrirBanco } from '../src/main/db/conexao';
import { Migrador } from '../src/main/db/migrador';

const TABELAS_ESPERADAS = [
  '_migrations',
  'alunos',
  'aulas',
  'emprestimos',
  'estornos',
  'instrumentos',
  'instrumentos_estudo',
  'lembretes_log',
  'matriculas',
  'mensalidades',
  'pagamentos',
  'produtos',
  'professores',
  'turmas',
  'usuarios'
];

function criarBancoComSchema(): ReturnType<typeof abrirBanco> {
  const banco = abrirBanco(':memory:');
  new Migrador(banco).aplicar();
  return banco;
}

describe('migrations', () => {
  it('cria todas as tabelas e aplica o seed de instrumentos de estudo', () => {
    const banco = criarBancoComSchema();
    try {
      const linhas = banco
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
        .all() as Array<{ name: string }>;
      const nomes = linhas.map((linha) => linha.name).sort();
      expect(nomes).toEqual([...TABELAS_ESPERADAS].sort());

      const seed = banco
        .prepare('SELECT COUNT(*) AS total FROM instrumentos_estudo')
        .get() as { total: number };
      expect(seed.total).toBeGreaterThanOrEqual(8);
    } finally {
      banco.close();
    }
  });

  it('é idempotente', () => {
    const banco = criarBancoComSchema();
    try {
      const novas = new Migrador(banco).aplicar();
      expect(novas).toBe(0);

      const versoes = new Migrador(banco).versoesAplicadas();
      expect([...versoes].sort()).toEqual([1, 2, 3]);
    } finally {
      banco.close();
    }
  });

  it('mantém foreign keys ativas e uniquidade de matrícula', () => {
    const banco = criarBancoComSchema();
    try {
      expect(banco.pragma('foreign_keys', { simple: true })).toBe(1);

      banco.exec(`
        INSERT INTO professores (nome, especialidade) VALUES ('Prof', 'Piano');
        INSERT INTO alunos (nome, cep, logradouro, numero, bairro, cidade, uf)
          VALUES ('Aluno', '01001000', 'Rua', '1', 'Centro', 'São Paulo', 'SP');
        INSERT INTO turmas (nome, professor_id, tipo, dia_semana, horario, capacidade)
          VALUES ('Turma A', 1, 'grupo', 1, '10:00', 5);
      `);

      const estudo = banco
        .prepare('SELECT id FROM instrumentos_estudo WHERE nome = ?')
        .get('Piano') as { id: number };

      const inserir = (): void => {
        banco
          .prepare(
            `INSERT INTO matriculas (aluno_id, turma_id, instrumento_estudo_id, data_matricula)
             VALUES (?, ?, ?, ?)`
          )
          .run(1, 1, estudo.id, '2026-11-28');
      };

      inserir();
      expect(() => inserir()).toThrow();
    } finally {
      banco.close();
    }
  });

  it('impede dois empréstimos abertos para o mesmo instrumento físico', () => {
    const banco = criarBancoComSchema();
    try {
      banco.exec(`
        INSERT INTO instrumentos (nome, categoria, estado) VALUES ('Violão', 'cordas', 'bom');
        INSERT INTO alunos (nome, cep, logradouro, numero, bairro, cidade, uf)
          VALUES ('Aluno', '01001000', 'Rua', '1', 'Centro', 'São Paulo', 'SP');
      `);

      const inserir = (): void => {
        banco
          .prepare(
            `INSERT INTO emprestimos (instrumento_id, aluno_id, data_saida)
             VALUES (?, ?, ?)`
          )
          .run(1, 1, '2026-11-28');
      };

      inserir();
      expect(() => inserir()).toThrow();
    } finally {
      banco.close();
    }
  });
});
