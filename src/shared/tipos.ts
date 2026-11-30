/** Tipos compartilhados entre main, preload e renderer. Nenhum `any`. */

export type CodigoErro =
  | 'VALIDATION_ERROR'
  | 'NAO_AUTENTICADO'
  | 'NAO_AUTORIZADO'
  | 'NAO_ENCONTRADO'
  | 'CONFLITO'
  | 'API_EXTERNA'
  | 'TIMEOUT'
  | 'LIMITE_API'
  | 'CONFIGURACAO'
  | 'INTERNO';

export interface ErroApp {
  codigo: CodigoErro;
  mensagem: string;
  detalhes?: Record<string, unknown>;
}

export type Resposta<T> =
  | { ok: true; dados: T }
  | { ok: false; erro: ErroApp };

export type Perfil = 'admin' | 'professor' | 'recepcionista';
export type StatusAula = 'agendada' | 'realizada' | 'reposicao' | 'cancelada';
export type StatusMensalidade = 'aberta' | 'paga' | 'atrasada' | 'cancelada';
export type EstadoInstrumento = 'otimo' | 'bom' | 'regular' | 'danificado';
export type TipoInstrumentoFisico = 'cordas' | 'teclas' | 'sopro' | 'percussao' | 'outro';
export type TipoTurma = 'individual' | 'grupo';
export type MetodoPagamento = 'pix' | 'dinheiro' | 'cartao' | 'boleto' | 'outro';
export type FonteCotacao = 'frankfurter' | 'manual';
export type StatusLembrete = 'enviado' | 'falhou' | 'dry_run' | 'pulado';
export type Idioma = 'pt' | 'en' | 'es';

type Auditoria = 'id' | 'criadoEm' | 'atualizadoEm';

export interface AlunoDTO {
  id: number;
  nome: string;
  email?: string;
  telefone?: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
  optInLembrete: boolean;
  telegramChatId?: string;
  consentimentoEm?: string;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export interface ProfessorDTO {
  id: number;
  nome: string;
  email?: string;
  telefone?: string;
  especialidade: string;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export interface InstrumentoDTO {
  id: number;
  nome: string;
  categoria: TipoInstrumentoFisico;
  numeroSerie?: string;
  estado: EstadoInstrumento;
  disponivel: boolean;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export interface InstrumentoEstudoDTO {
  id: number;
  nome: string;
  descricao?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface TurmaDTO {
  id: number;
  nome: string;
  professorId: number;
  instrumentoEstudoSugeridoId?: number;
  tipo: TipoTurma;
  diaSemana: number;
  horario: string;
  capacidade: number;
  ativa: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export interface MatriculaDTO {
  id: number;
  alunoId: number;
  turmaId: number;
  instrumentoEstudoId: number;
  dataMatricula: string;
  ativa: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export interface AulaDTO {
  id: number;
  turmaId: number;
  data: string;
  horario: string;
  status: StatusAula;
  criadoEm: string;
  atualizadoEm: string;
}

export interface MensalidadeDTO {
  id: number;
  alunoId: number;
  competencia: string;
  valorCents: number;
  vencimento: string;
  status: StatusMensalidade;
  canceladaEm?: string;
  canceladaPorUsuarioId?: number;
  cancelamentoJustificativa?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface PagamentoDTO {
  id: number;
  mensalidadeId: number;
  valorPagoCents: number;
  dataPagamento: string;
  metodo: MetodoPagamento;
  observacao?: string;
  criadoEm: string;
}

export interface EstornoDTO {
  id: number;
  pagamentoId: number;
  valorCents: number;
  dataEstorno: string;
  usuarioId: number;
  justificativa: string;
  metodo?: MetodoPagamento;
  criadoEm: string;
}

export interface EmprestimoDTO {
  id: number;
  instrumentoId: number;
  alunoId: number;
  responsavelUsuarioId?: number;
  dataSaida: string;
  dataDevolucao?: string;
  observacao?: string;
  /** Campos calculados no service; não existem como coluna no banco. */
  previsaoDevolucao?: string;
  atrasado?: boolean;
  criadoEm: string;
}

export interface ProdutoDTO {
  id: number;
  nome: string;
  precoUsdCents?: number;
  cotacaoUsdBrlMicros?: number;
  cotacaoFonte?: FonteCotacao;
  cotacaoData?: string;
  justificativaAjuste?: string;
  margemBps: number;
  precoBrlCents?: number;
  estoque: number;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export interface UsuarioDTO {
  id: number;
  professorId?: number;
  nome: string;
  email: string;
  perfil: Perfil;
  ativo: boolean;
  criadoEm: string;
}

export interface EnderecoDTO {
  cep: string;
  logradouro: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export interface CotacaoDTO {
  moedaOrigem: 'USD';
  moedaDestino: 'BRL';
  taxaMicros: number;
  data: string;
  fonte: FonteCotacao;
}

export interface TraducaoDTO {
  textoOriginal: string;
  textoTraduzido: string;
  idiomaOrigem: Idioma;
  idiomaDestino: Idioma;
  provedor: string;
  confianca?: number;
  aviso: string;
}

export interface SaldoMensalidadeDTO {
  mensalidadeId: number;
  valorCents: number;
  pagoCents: number;
  saldoCents: number;
  atrasada: boolean;
  diasAtraso: number;
  status: StatusMensalidade;
}

export interface ListaAtrasadosDTO {
  aluno: AlunoDTO;
  mensalidade: MensalidadeDTO;
  saldo: SaldoMensalidadeDTO;
}

export interface ResumoLembretesDTO {
  processadas: number;
  enviadas: number;
  falhas: number;
  puladas: number;
  dryRun: boolean;
}

export interface RegistroLembreteDTO {
  id: number;
  aulaId: number;
  alunoId: number;
  canal: 'telegram';
  status: StatusLembrete;
  tentativas: number;
  enviadoEm?: string;
}

export type LembreteDTO = RegistroLembreteDTO;

export interface ResultadoEnvioDTO {
  status: 'enviado' | 'dry_run';
  mensagem?: string;
}

export type CriarAlunoInput = Omit<AlunoDTO, Auditoria | 'consentimentoEm' | 'ativo'>;
export type AtualizarAlunoInput = Partial<CriarAlunoInput>;

export type CriarProfessorInput = Omit<ProfessorDTO, Auditoria | 'ativo'>;
export type AtualizarProfessorInput = Partial<CriarProfessorInput>;

export type CriarInstrumentoInput = Omit<InstrumentoDTO, Auditoria | 'ativo'>;
export type AtualizarInstrumentoInput = Partial<CriarInstrumentoInput>;

export type CriarInstrumentoEstudoInput = Omit<InstrumentoEstudoDTO, Auditoria>;
export type AtualizarInstrumentoEstudoInput = Partial<CriarInstrumentoEstudoInput>;

export type CriarTurmaInput = Omit<TurmaDTO, Auditoria | 'ativa'>;
export type AtualizarTurmaInput = Partial<CriarTurmaInput>;

export type CriarMatriculaInput = Omit<MatriculaDTO, Auditoria | 'ativa'>;
export type AtualizarMatriculaInput = Partial<CriarMatriculaInput>;

export type CriarAulaInput = Omit<AulaDTO, Auditoria>;
export type AtualizarAulaInput = Partial<CriarAulaInput>;

export type CriarMensalidadeInput = Omit<
  MensalidadeDTO,
  | Auditoria
  | 'status'
  | 'canceladaEm'
  | 'canceladaPorUsuarioId'
  | 'cancelamentoJustificativa'
>;
export type AtualizarMensalidadeInput = Partial<CriarMensalidadeInput>;

export type CriarPagamentoInput = Omit<PagamentoDTO, Auditoria>;
export type AtualizarPagamentoInput = Partial<CriarPagamentoInput>;

export type CriarEmprestimoInput = Omit<
  EmprestimoDTO,
  Auditoria | 'dataDevolucao' | 'previsaoDevolucao' | 'atrasado'
>;
export type AtualizarEmprestimoInput = Partial<CriarEmprestimoInput>;

export type CriarProdutoInput = Omit<
  ProdutoDTO,
  | Auditoria
  | 'ativo'
  | 'cotacaoUsdBrlMicros'
  | 'cotacaoFonte'
  | 'cotacaoData'
  | 'justificativaAjuste'
  | 'precoBrlCents'
>;
export type AtualizarProdutoInput = Partial<CriarProdutoInput>;

export type CriarUsuarioInput = Omit<UsuarioDTO, 'id' | 'criadoEm'> & { senha: string };
export type AtualizarUsuarioInput = Partial<Omit<CriarUsuarioInput, 'senha'>> & {
  senha?: string;
};

export interface LoginInput {
  email: string;
  senha: string;
}

export interface ConsultarCotacaoInput {
  moedaOrigem: 'USD';
  moedaDestino: 'BRL';
}

export interface TraduzirInput {
  texto: string;
  idiomaOrigem: Idioma;
  idiomaDestino: Idioma;
}

export interface RecalcularPrecoInput {
  id: number;
  novaCotacaoMicros?: number;
  justificativa?: string;
}

export interface CancelarMensalidadeInput {
  id: number;
  justificativa: string;
}

export interface EstornarPagamentoInput {
  pagamentoId: number;
  valorCents: number;
  justificativa: string;
  metodo?: MetodoPagamento;
}

export interface CrudApi<Leitura, Criar, Atualizar> {
  listar(filtro?: Partial<Leitura>): Promise<Resposta<Leitura[]>>;
  obter(id: number): Promise<Resposta<Leitura>>;
  criar(input: Criar): Promise<Resposta<Leitura>>;
  atualizar(input: Atualizar & { id: number }): Promise<Resposta<Leitura>>;
  excluir(id: number): Promise<Resposta<{ id: number }>>;
}

export interface ApiRenderer {
  readonly auth: {
    login(input: LoginInput): Promise<Resposta<UsuarioDTO>>;
    logout(): Promise<Resposta<{ sucesso: true }>>;
    sessao(): Promise<Resposta<UsuarioDTO | null>>;
  };
  readonly aluno: CrudApi<AlunoDTO, CriarAlunoInput, AtualizarAlunoInput>;
  readonly professor: CrudApi<ProfessorDTO, CriarProfessorInput, AtualizarProfessorInput>;
  readonly instrumento: CrudApi<InstrumentoDTO, CriarInstrumentoInput, AtualizarInstrumentoInput>;
  readonly instrumentoEstudo: CrudApi<
    InstrumentoEstudoDTO,
    CriarInstrumentoEstudoInput,
    AtualizarInstrumentoEstudoInput
  >;
  readonly turma: CrudApi<TurmaDTO, CriarTurmaInput, AtualizarTurmaInput>;
  readonly matricula: CrudApi<MatriculaDTO, CriarMatriculaInput, AtualizarMatriculaInput>;
  readonly aula: CrudApi<AulaDTO, CriarAulaInput, AtualizarAulaInput> & {
    alterarStatus(input: {
      id: number;
      status: StatusAula;
    }): Promise<Resposta<AulaDTO>>;
  };
  readonly mensalidade: CrudApi<
    MensalidadeDTO,
    CriarMensalidadeInput,
    AtualizarMensalidadeInput
  > & {
    calcularSaldo(input: { mensalidadeId: number }): Promise<Resposta<SaldoMensalidadeDTO>>;
    listarAtrasadas(input: { ate?: string }): Promise<Resposta<ListaAtrasadosDTO[]>>;
    cancelar(input: CancelarMensalidadeInput): Promise<Resposta<MensalidadeDTO>>;
  };
  readonly pagamento: CrudApi<PagamentoDTO, CriarPagamentoInput, AtualizarPagamentoInput> & {
    estornar(input: EstornarPagamentoInput): Promise<Resposta<EstornoDTO>>;
  };
  readonly emprestimo: CrudApi<EmprestimoDTO, CriarEmprestimoInput, AtualizarEmprestimoInput> & {
    devolver(input: { id: number; dataDevolucao?: string }): Promise<Resposta<EmprestimoDTO>>;
    listarAbertos(): Promise<Resposta<EmprestimoDTO[]>>;
  };
  readonly produto: CrudApi<ProdutoDTO, CriarProdutoInput, AtualizarProdutoInput> & {
    recalcularPreco(input: RecalcularPrecoInput): Promise<Resposta<ProdutoDTO>>;
    aplicarCotacao(input: { id: number }): Promise<Resposta<ProdutoDTO>>;
  };
  readonly usuario: CrudApi<UsuarioDTO, CriarUsuarioInput, AtualizarUsuarioInput>;
  readonly cep: { consultar(input: { cep: string }): Promise<Resposta<EnderecoDTO>> };
  readonly cotacao: {
    consultar(input: ConsultarCotacaoInput): Promise<Resposta<CotacaoDTO>>;
  };
  readonly traducao: { traduzir(input: TraduzirInput): Promise<Resposta<TraducaoDTO>> };
  readonly lembrete: {
    processarAmanha(input: { dryRun?: boolean }): Promise<Resposta<ResumoLembretesDTO>>;
    listar(input: { aulaId?: number }): Promise<Resposta<RegistroLembreteDTO[]>>;
  };
}

declare global {
  interface Window {
    readonly api: ApiRenderer;
  }
}
