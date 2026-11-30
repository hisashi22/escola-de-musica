import type { Conexao } from '../db/conexao';
import { integracoesNaoConfiguradas } from '../integracoes';
import type { Integracoes } from '../integracoes/contratos';
import { Repositorios } from '../repositorios';
import { ServicoAutenticacao } from './autenticacao';
import {
  ServicoAlunos,
  ServicoInstrumentos,
  ServicoInstrumentosEstudo,
  ServicoProfessores
} from './cadastros';
import { criarContexto, type OpcoesServicos } from './contexto';
import { ServicoAulas, ServicoMatriculas, ServicoTurmas } from './ensino';
import { ServicoMensalidades, ServicoPagamentos } from './financeiro';
import { ServicoIntegracoes } from './integracoes';
import { ServicoLembretes } from './lembretes';
import { ServicoEmprestimos, ServicoProdutos, ServicoUsuarios } from './operacao';
import { ServicoRetencao } from './retencao';

/** Contêiner único: main injeta os services nos handlers; testes injetam banco em memória. */
export class Servicos {
  readonly repositorios: Repositorios;
  readonly autenticacao: ServicoAutenticacao;
  readonly alunos: ServicoAlunos;
  readonly professores: ServicoProfessores;
  readonly instrumentos: ServicoInstrumentos;
  readonly instrumentosEstudo: ServicoInstrumentosEstudo;
  readonly turmas: ServicoTurmas;
  readonly matriculas: ServicoMatriculas;
  readonly aulas: ServicoAulas;
  readonly mensalidades: ServicoMensalidades;
  readonly pagamentos: ServicoPagamentos;
  readonly emprestimos: ServicoEmprestimos;
  readonly produtos: ServicoProdutos;
  readonly usuarios: ServicoUsuarios;
  readonly integracoes: ServicoIntegracoes;
  readonly adaptadores: Integracoes;
  readonly lembretes: ServicoLembretes;
  readonly retencao: ServicoRetencao;

  constructor(
    banco: Conexao,
    opcoes: OpcoesServicos & { readonly integracoes?: Integracoes } = {}
  ) {
    this.repositorios = new Repositorios(banco);
    const ctx = criarContexto(this.repositorios, opcoes, integracoesNaoConfiguradas);

    this.autenticacao = new ServicoAutenticacao(ctx);
    this.alunos = new ServicoAlunos(ctx);
    this.professores = new ServicoProfessores(ctx);
    this.instrumentos = new ServicoInstrumentos(ctx);
    this.instrumentosEstudo = new ServicoInstrumentosEstudo(ctx);
    this.turmas = new ServicoTurmas(ctx);
    this.matriculas = new ServicoMatriculas(ctx);
    this.aulas = new ServicoAulas(ctx);
    this.mensalidades = new ServicoMensalidades(ctx);
    this.pagamentos = new ServicoPagamentos(ctx, (id) => this.mensalidades.recalcularStatus(id));
    this.emprestimos = new ServicoEmprestimos(ctx);
    this.produtos = new ServicoProdutos(ctx);
    this.usuarios = new ServicoUsuarios(ctx);
    this.integracoes = new ServicoIntegracoes(ctx.integracoes);
    this.adaptadores = ctx.integracoes;
    this.lembretes = new ServicoLembretes(ctx, this.alunos);
    this.retencao = new ServicoRetencao(ctx);
  }
}
