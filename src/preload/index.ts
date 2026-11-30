import { contextBridge, ipcRenderer } from 'electron';
import { CANAIS } from '../shared/canais';
import type {
  AlunoDTO,
  ApiRenderer,
  AulaDTO,
  CancelarMensalidadeInput,
  ConsultarCotacaoInput,
  CotacaoDTO,
  CriarAlunoInput,
  CriarAulaInput,
  CriarEmprestimoInput,
  CriarInstrumentoEstudoInput,
  CriarInstrumentoInput,
  CriarMatriculaInput,
  CriarMensalidadeInput,
  CriarPagamentoInput,
  CriarProdutoInput,
  CriarProfessorInput,
  CriarTurmaInput,
  CriarUsuarioInput,
  CrudApi,
  EmprestimoDTO,
  EnderecoDTO,
  EstornoDTO,
  EstornarPagamentoInput,
  InstrumentoDTO,
  InstrumentoEstudoDTO,
  ListaAtrasadosDTO,
  LoginInput,
  MatriculaDTO,
  MensalidadeDTO,
  PagamentoDTO,
  ProdutoDTO,
  ProfessorDTO,
  RecalcularPrecoInput,
  RegistroLembreteDTO,
  Resposta,
  ResumoLembretesDTO,
  SaldoMensalidadeDTO,
  StatusAula,
  TraducaoDTO,
  TraduzirInput,
  TurmaDTO,
  UsuarioDTO,
  AtualizarAlunoInput,
  AtualizarAulaInput,
  AtualizarEmprestimoInput,
  AtualizarInstrumentoEstudoInput,
  AtualizarInstrumentoInput,
  AtualizarMatriculaInput,
  AtualizarMensalidadeInput,
  AtualizarPagamentoInput,
  AtualizarProdutoInput,
  AtualizarProfessorInput,
  AtualizarTurmaInput,
  AtualizarUsuarioInput
} from '../shared/tipos';

interface CanaisCrud {
  readonly LISTAR: string;
  readonly OBTER: string;
  readonly CRIAR: string;
  readonly ATUALIZAR: string;
  readonly EXCLUIR: string;
}

function invocar<T>(canal: string): () => Promise<Resposta<T>> {
  return () => ipcRenderer.invoke(canal) as Promise<Resposta<T>>;
}

function invocarCom<TEntrada, TSaida>(
  canal: string
): (entrada: TEntrada) => Promise<Resposta<TSaida>> {
  return (entrada: TEntrada) =>
    ipcRenderer.invoke(canal, entrada) as Promise<Resposta<TSaida>>;
}

function crud<Leitura, Criar, Atualizar>(canais: CanaisCrud): CrudApi<Leitura, Criar, Atualizar> {
  return {
    listar: (filtro?: Partial<Leitura>) =>
      ipcRenderer.invoke(canais.LISTAR, filtro) as Promise<Resposta<Leitura[]>>,
    obter: (id: number) =>
      ipcRenderer.invoke(canais.OBTER, id) as Promise<Resposta<Leitura>>,
    criar: (input: Criar) =>
      ipcRenderer.invoke(canais.CRIAR, input) as Promise<Resposta<Leitura>>,
    atualizar: (input: Atualizar & { id: number }) =>
      ipcRenderer.invoke(canais.ATUALIZAR, input) as Promise<Resposta<Leitura>>,
    excluir: (id: number) =>
      ipcRenderer.invoke(canais.EXCLUIR, id) as Promise<Resposta<{ id: number }>>
  };
}

const api: ApiRenderer = {
  auth: {
    login: invocarCom<LoginInput, UsuarioDTO>(CANAIS.AUTH.LOGIN),
    logout: invocar<{ sucesso: true }>(CANAIS.AUTH.LOGOUT),
    sessao: invocar<UsuarioDTO | null>(CANAIS.AUTH.SESSAO)
  },
  aluno: crud<AlunoDTO, CriarAlunoInput, AtualizarAlunoInput>(CANAIS.ALUNO),
  professor: crud<ProfessorDTO, CriarProfessorInput, AtualizarProfessorInput>(CANAIS.PROFESSOR),
  instrumento: crud<InstrumentoDTO, CriarInstrumentoInput, AtualizarInstrumentoInput>(
    CANAIS.INSTRUMENTO
  ),
  instrumentoEstudo: crud<
    InstrumentoEstudoDTO,
    CriarInstrumentoEstudoInput,
    AtualizarInstrumentoEstudoInput
  >(CANAIS.INSTRUMENTO_ESTUDO),
  turma: crud<TurmaDTO, CriarTurmaInput, AtualizarTurmaInput>(CANAIS.TURMA),
  matricula: crud<MatriculaDTO, CriarMatriculaInput, AtualizarMatriculaInput>(CANAIS.MATRICULA),
  aula: {
    ...crud<AulaDTO, CriarAulaInput, AtualizarAulaInput>(CANAIS.AULA),
    alterarStatus: invocarCom<{ id: number; status: StatusAula }, AulaDTO>(
      CANAIS.AULA_STATUS.ALTERAR
    )
  },
  mensalidade: {
    ...crud<MensalidadeDTO, CriarMensalidadeInput, AtualizarMensalidadeInput>(
      CANAIS.MENSALIDADE
    ),
    calcularSaldo: invocarCom<{ mensalidadeId: number }, SaldoMensalidadeDTO>(
      CANAIS.MENSALIDADE_NEGOCIO.CALCULAR_SALDO
    ),
    listarAtrasadas: invocarCom<{ ate?: string }, ListaAtrasadosDTO[]>(
      CANAIS.MENSALIDADE_NEGOCIO.LISTAR_ATRASADAS
    ),
    cancelar: invocarCom<CancelarMensalidadeInput, MensalidadeDTO>(
      CANAIS.MENSALIDADE_NEGOCIO.CANCELAR
    )
  },
  pagamento: {
    ...crud<PagamentoDTO, CriarPagamentoInput, AtualizarPagamentoInput>(CANAIS.PAGAMENTO),
    estornar: invocarCom<EstornarPagamentoInput, EstornoDTO>(CANAIS.PAGAMENTO_NEGOCIO.ESTORNAR)
  },
  emprestimo: {
    ...crud<EmprestimoDTO, CriarEmprestimoInput, AtualizarEmprestimoInput>(CANAIS.EMPRESTIMO),
    devolver: invocarCom<{ id: number; dataDevolucao?: string }, EmprestimoDTO>(
      CANAIS.EMPRESTIMO_NEGOCIO.DEVOLVER
    ),
    listarAbertos: invocar<EmprestimoDTO[]>(CANAIS.EMPRESTIMO_NEGOCIO.LISTAR_ABERTOS)
  },
  produto: {
    ...crud<ProdutoDTO, CriarProdutoInput, AtualizarProdutoInput>(CANAIS.PRODUTO),
    recalcularPreco: invocarCom<RecalcularPrecoInput, ProdutoDTO>(
      CANAIS.PRODUTO_NEGOCIO.RECALCULAR_PRECO
    ),
    aplicarCotacao: invocarCom<{ id: number }, ProdutoDTO>(
      CANAIS.PRODUTO_NEGOCIO.APLICAR_COTACAO
    )
  },
  usuario: crud<UsuarioDTO, CriarUsuarioInput, AtualizarUsuarioInput>(CANAIS.USUARIO),
  cep: {
    consultar: invocarCom<{ cep: string }, EnderecoDTO>(CANAIS.CEP.CONSULTAR)
  },
  cotacao: {
    consultar: invocarCom<ConsultarCotacaoInput, CotacaoDTO>(CANAIS.COTACAO.CONSULTAR)
  },
  traducao: {
    traduzir: invocarCom<TraduzirInput, TraducaoDTO>(CANAIS.TRADUCAO.TRADUZIR)
  },
  lembrete: {
    processarAmanha: invocarCom<{ dryRun?: boolean }, ResumoLembretesDTO>(
      CANAIS.LEMBRETE.PROCESSAR_AMANHA
    ),
    listar: invocarCom<{ aulaId?: number }, RegistroLembreteDTO[]>(CANAIS.LEMBRETE.LISTAR)
  }
};

contextBridge.exposeInMainWorld('api', api);
