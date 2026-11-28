import type Database from 'better-sqlite3';
import type { Conexao } from '../db/conexao';

export type DadosGravacao = Record<string, unknown>;

const IDENTIFICADOR = /^[a-z][a-z0-9_]*$/;

/**
 * Repositório genérico com SQL parametrizado e nomes de colunas vindos apenas
 * das subclasses (nunca de input do usuário).
 */
export abstract class RepositorioBase<T extends { id: number }> {
  private readonly statements = new Map<string, Database.Statement>();

  protected abstract readonly tabela: string;
  protected abstract readonly colunas: readonly string[];
  protected readonly colunasVisiveis?: readonly string[];
  protected readonly colunasBooleanas: readonly string[] = [];

  constructor(protected readonly banco: Conexao) {}

  /** Executa várias operações do repositório em uma única transação SQLite. */
  transacionar<TSaida>(executar: () => TSaida): TSaida {
    return this.banco.transaction(executar)();
  }

  listar(): T[] {
    const sql = `SELECT ${this.colunasParaLeitura} FROM ${this.tabela} ORDER BY id`;
    const linhas = this.preparar(sql).all() as Array<Record<string, unknown>>;
    return linhas.map((linha) => this.mapear(linha));
  }

  obter(id: number): T | undefined {
    const sql = `SELECT ${this.colunasParaLeitura} FROM ${this.tabela} WHERE id = ?`;
    const linha = this.preparar(sql).get(id) as Record<string, unknown> | undefined;
    return linha ? this.mapear(linha) : undefined;
  }

  existe(id: number): boolean {
    return this.obter(id) !== undefined;
  }

  criar(dados: DadosGravacao): number {
    this.validarIdentificadores();
    const pares = Object.entries(dados).filter(([, valor]) => valor !== undefined);
    if (pares.length === 0) {
      throw new Error('Nenhum campo informado para criação');
    }

    const colunas = pares.map(([coluna]) => coluna);
    this.validarColunasDeEntrada(colunas);
    const marcadores = colunas.map(() => '?').join(', ');
    const sql = `INSERT INTO ${this.tabela} (${colunas.join(', ')}) VALUES (${marcadores})`;
    const resultado = this.preparar(sql).run(...pares.map(([, valor]) => this.paraSql(valor)));
    return Number(resultado.lastInsertRowid);
  }

  atualizar(id: number, dados: DadosGravacao): boolean {
    this.validarIdentificadores();
    const pares = Object.entries(dados).filter(([, valor]) => valor !== undefined);
    if (pares.length === 0) {
      throw new Error('Nenhum campo informado para atualização');
    }

    this.validarColunasDeEntrada(pares.map(([coluna]) => coluna));
    const atribuicoes = pares.map(([coluna]) => `${coluna} = ?`).join(', ');
    const sql = `UPDATE ${this.tabela} SET ${atribuicoes} WHERE id = ?`;
    const valores = [...pares.map(([, valor]) => this.paraSql(valor)), id];
    const resultado = this.preparar(sql).run(...valores);
    return resultado.changes > 0;
  }

  excluir(id: number): boolean {
    this.validarIdentificadores();
    const sql = `DELETE FROM ${this.tabela} WHERE id = ?`;
    return this.preparar(sql).run(id).changes > 0;
  }

  protected get colunasParaLeitura(): string {
    this.validarIdentificadores();
    return (this.colunasVisiveis ?? this.colunas).join(', ');
  }

  protected preparar(sql: string): Database.Statement {
    const existente = this.statements.get(sql);
    if (existente) {
      return existente;
    }
    const criada = this.banco.prepare(sql);
    this.statements.set(sql, criada);
    return criada;
  }

  protected mapear(linha: Record<string, unknown>): T {
    const resultado: Record<string, unknown> = {};

    for (const [chave, valor] of Object.entries(linha)) {
      const nome = chave.replace(
        /_([a-z])/g,
        (_correspondencia: string, letra: string) => letra.toUpperCase()
      );

      if (valor === null) {
        resultado[nome] = undefined;
        continue;
      }

      if (this.colunasBooleanas.includes(chave) && (valor === 0 || valor === 1)) {
        resultado[nome] = valor === 1;
        continue;
      }

      resultado[nome] = valor;
    }

    return resultado as T;
  }

  protected paraSql(valor: unknown): unknown {
    if (typeof valor === 'boolean') {
      return valor ? 1 : 0;
    }
    if (valor === undefined) {
      return null;
    }
    return valor;
  }

  private validarIdentificadores(): void {
    if (!IDENTIFICADOR.test(this.tabela)) {
      throw new Error(`Nome de tabela inválido: ${this.tabela}`);
    }
    for (const coluna of this.colunas) {
      if (!IDENTIFICADOR.test(coluna)) {
        throw new Error(`Nome de coluna inválido: ${coluna}`);
      }
    }
  }

  private validarColunasDeEntrada(colunas: readonly string[]): void {
    for (const coluna of colunas) {
      if (!this.colunas.includes(coluna)) {
        throw new Error(`Coluna não permitida: ${coluna}`);
      }
    }
  }
}
