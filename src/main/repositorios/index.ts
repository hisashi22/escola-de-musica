import type { Conexao } from '../db/conexao';
import {
  RepositorioAlunos,
  RepositorioInstrumentos,
  RepositorioInstrumentosEstudo,
  RepositorioProfessores
} from './cadastros';
import { RepositorioAulas, RepositorioMatriculas, RepositorioTurmas } from './ensino';
import { RepositorioEstornos, RepositorioMensalidades, RepositorioPagamentos } from './financeiro';
import {
  RepositorioEmprestimos,
  RepositorioLembretesLog,
  RepositorioProdutos,
  RepositorioUsuarios
} from './operacao';

/** Contêiner único de repositórios, injetado nos services na etapa 3. */
export class Repositorios {
  readonly alunos: RepositorioAlunos;
  readonly professores: RepositorioProfessores;
  readonly instrumentos: RepositorioInstrumentos;
  readonly instrumentosEstudo: RepositorioInstrumentosEstudo;
  readonly turmas: RepositorioTurmas;
  readonly matriculas: RepositorioMatriculas;
  readonly aulas: RepositorioAulas;
  readonly mensalidades: RepositorioMensalidades;
  readonly pagamentos: RepositorioPagamentos;
  readonly estornos: RepositorioEstornos;
  readonly emprestimos: RepositorioEmprestimos;
  readonly produtos: RepositorioProdutos;
  readonly usuarios: RepositorioUsuarios;
  readonly lembretesLog: RepositorioLembretesLog;

  constructor(banco: Conexao) {
    this.alunos = new RepositorioAlunos(banco);
    this.professores = new RepositorioProfessores(banco);
    this.instrumentos = new RepositorioInstrumentos(banco);
    this.instrumentosEstudo = new RepositorioInstrumentosEstudo(banco);
    this.turmas = new RepositorioTurmas(banco);
    this.matriculas = new RepositorioMatriculas(banco);
    this.aulas = new RepositorioAulas(banco);
    this.mensalidades = new RepositorioMensalidades(banco);
    this.pagamentos = new RepositorioPagamentos(banco);
    this.estornos = new RepositorioEstornos(banco);
    this.emprestimos = new RepositorioEmprestimos(banco);
    this.produtos = new RepositorioProdutos(banco);
    this.usuarios = new RepositorioUsuarios(banco);
    this.lembretesLog = new RepositorioLembretesLog(banco);
  }
}
