/** Schemas zod compartilhados. Fonte da verdade para validação no main. */
import { z } from 'zod';

const SENHAS_FRACAS = new Set([
  '123456789012',
  'senha123456',
  'password123',
  'qwerty123456',
  'escola123456'
]);

export const idSchema = z.number().int().positive();

export const cepSchema = z
  .string()
  .trim()
  .transform((valor) => valor.replace(/\D/g, ''))
  .pipe(z.string().regex(/^\d{8}$/, 'CEP deve conter exatamente 8 dígitos'));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('E-mail inválido')
  .max(254);

export const senhaSchema = z
  .string()
  .min(12, 'Senha deve ter no mínimo 12 caracteres')
  .regex(/[A-Za-z]/, 'Senha deve conter ao menos uma letra')
  .regex(/[0-9]/, 'Senha deve conter ao menos um dígito')
  .refine((valor) => !SENHAS_FRACAS.has(valor.toLowerCase()), 'Senha muito comum');

export const dataIsoSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar em YYYY-MM-DD');
export const competenciaSchema = z.string().regex(/^\d{4}-\d{2}$/, 'Competência deve estar em YYYY-MM');
export const horaSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário deve estar em HH:MM');
export const ufSchema = z.string().regex(/^[A-Z]{2}$/, 'UF deve ter 2 letras maiúsculas');

export const loginSchema = z
  .object({ email: emailSchema, senha: z.string().min(1) })
  .strict();

export const consultarCepSchema = z.object({ cep: cepSchema }).strict();

export const consultarCotacaoSchema = z
  .object({
    moedaOrigem: z.literal('USD'),
    moedaDestino: z.literal('BRL')
  })
  .strict();

export const idiomaSchema = z.enum(['pt', 'en', 'es']);

export const traduzirSchema = z
  .object({
    texto: z.string().trim().min(1).max(450, 'Texto muito longo para a API de tradução'),
    idiomaOrigem: idiomaSchema,
    idiomaDestino: idiomaSchema
  })
  .strict()
  .refine((valor) => valor.idiomaOrigem !== valor.idiomaDestino, {
    message: 'Idioma de origem e destino devem ser diferentes',
    path: ['idiomaDestino']
  });

export const perfilSchema = z.enum(['admin', 'professor', 'recepcionista']);
export const statusAulaSchema = z.enum(['agendada', 'realizada', 'reposicao', 'cancelada']);
export const statusMensalidadeSchema = z.enum(['aberta', 'paga', 'atrasada', 'cancelada']);
export const metodoPagamentoSchema = z.enum(['pix', 'dinheiro', 'cartao', 'boleto', 'outro']);
export const estadoInstrumentoSchema = z.enum(['otimo', 'bom', 'regular', 'danificado']);
export const tipoInstrumentoSchema = z.enum(['cordas', 'teclas', 'sopro', 'percussao', 'outro']);
export const tipoTurmaSchema = z.enum(['individual', 'grupo']);

/** Schemas de entrada do CRUD. `.strict()` rejeita campos extras enviados ao IPC. */
const textoObrigatorio = z.string().trim().min(1).max(200);
const textoOpcional = z.string().trim().max(200).optional();
const inteiroPositivo = z.number().int().positive();
const inteiroNaoNegativo = z.number().int().nonnegative();

export const criarAlunoSchema = z
  .object({
    nome: textoObrigatorio,
    email: emailSchema.optional(),
    telefone: textoOpcional,
    cep: cepSchema,
    logradouro: textoObrigatorio,
    numero: textoObrigatorio,
    complemento: textoOpcional,
    bairro: textoObrigatorio,
    cidade: textoObrigatorio,
    uf: ufSchema,
    optInLembrete: z.boolean().default(false),
    telegramChatId: z.string().trim().min(1).max(64).optional()
  })
  .strict();

export const atualizarAlunoSchema = criarAlunoSchema.partial().extend({ id: idSchema }).strict();

export const criarProfessorSchema = z
  .object({
    nome: textoObrigatorio,
    email: emailSchema.optional(),
    telefone: textoOpcional,
    especialidade: textoObrigatorio
  })
  .strict();

export const atualizarProfessorSchema = criarProfessorSchema
  .partial()
  .extend({ id: idSchema })
  .strict();

export const criarInstrumentoSchema = z
  .object({
    nome: textoObrigatorio,
    categoria: tipoInstrumentoSchema,
    numeroSerie: textoOpcional,
    estado: estadoInstrumentoSchema,
    disponivel: z.boolean().default(true)
  })
  .strict();

export const atualizarInstrumentoSchema = criarInstrumentoSchema
  .partial()
  .extend({ id: idSchema })
  .strict();

export const criarInstrumentoEstudoSchema = z
  .object({ nome: textoObrigatorio, descricao: textoOpcional })
  .strict();

export const atualizarInstrumentoEstudoSchema = criarInstrumentoEstudoSchema
  .partial()
  .extend({ id: idSchema })
  .strict();

export const criarTurmaSchema = z
  .object({
    nome: textoObrigatorio,
    professorId: idSchema,
    instrumentoEstudoSugeridoId: idSchema.optional(),
    tipo: tipoTurmaSchema,
    diaSemana: z.number().int().min(1).max(7),
    horario: horaSchema,
    capacidade: z.number().int().positive().max(100)
  })
  .strict();

export const atualizarTurmaSchema = criarTurmaSchema.partial().extend({ id: idSchema }).strict();

export const criarMatriculaSchema = z
  .object({
    alunoId: idSchema,
    turmaId: idSchema,
    instrumentoEstudoId: idSchema,
    dataMatricula: dataIsoSchema
  })
  .strict();

export const atualizarMatriculaSchema = criarMatriculaSchema
  .partial()
  .extend({ id: idSchema })
  .strict();

export const criarAulaSchema = z
  .object({
    turmaId: idSchema,
    data: dataIsoSchema,
    horario: horaSchema,
    status: statusAulaSchema.default('agendada')
  })
  .strict();

export const atualizarAulaSchema = criarAulaSchema.partial().extend({ id: idSchema }).strict();

export const alterarStatusAulaSchema = z
  .object({ id: idSchema, status: statusAulaSchema })
  .strict();

export const criarMensalidadeSchema = z
  .object({
    alunoId: idSchema,
    competencia: competenciaSchema,
    valorCents: inteiroPositivo,
    vencimento: dataIsoSchema
  })
  .strict();

export const atualizarMensalidadeSchema = criarMensalidadeSchema
  .partial()
  .extend({ id: idSchema })
  .strict();

export const criarPagamentoSchema = z
  .object({
    mensalidadeId: idSchema,
    valorPagoCents: inteiroPositivo,
    dataPagamento: dataIsoSchema,
    metodo: metodoPagamentoSchema,
    observacao: textoOpcional
  })
  .strict();

export const atualizarPagamentoSchema = criarPagamentoSchema
  .partial()
  .extend({ id: idSchema })
  .strict();

const justificativaObrigatoria = z.string().trim().min(3).max(500);

export const cancelarMensalidadeSchema = z
  .object({ id: idSchema, justificativa: justificativaObrigatoria })
  .strict();

export const estornarPagamentoSchema = z
  .object({
    pagamentoId: idSchema,
    valorCents: inteiroPositivo,
    justificativa: justificativaObrigatoria,
    metodo: metodoPagamentoSchema.optional()
  })
  .strict();

export const criarEmprestimoSchema = z
  .object({
    instrumentoId: idSchema,
    alunoId: idSchema,
    responsavelUsuarioId: idSchema.optional(),
    dataSaida: dataIsoSchema,
    observacao: textoOpcional
  })
  .strict();

export const atualizarEmprestimoSchema = criarEmprestimoSchema
  .partial()
  .extend({ id: idSchema })
  .strict();

export const devolverEmprestimoSchema = z
  .object({ id: idSchema, dataDevolucao: dataIsoSchema.optional() })
  .strict();

export const criarProdutoSchema = z
  .object({
    nome: textoObrigatorio,
    precoUsdCents: inteiroNaoNegativo.optional(),
    margemBps: z.number().int().min(0).max(10_000).default(0),
    estoque: inteiroNaoNegativo.default(0)
  })
  .strict();

export const atualizarProdutoSchema = criarProdutoSchema
  .partial()
  .extend({ id: idSchema })
  .strict();

export const recalcularPrecoSchema = z
  .object({
    id: idSchema,
    novaCotacaoMicros: inteiroPositivo.optional(),
    justificativa: z.string().trim().min(3).max(500).optional()
  })
  .strict();

export const criarUsuarioSchema = z
  .object({
    professorId: idSchema.optional(),
    nome: textoObrigatorio,
    email: emailSchema,
    perfil: perfilSchema,
    ativo: z.boolean().default(true),
    senha: senhaSchema
  })
  .strict();

export const atualizarUsuarioSchema = criarUsuarioSchema.partial().extend({ id: idSchema }).strict();

export const calcularSaldoSchema = z.object({ mensalidadeId: idSchema }).strict();
export const listarAtrasadasSchema = z.object({ ate: dataIsoSchema.optional() }).strict();
export const aplicarCotacaoSchema = z.object({ id: idSchema }).strict();
export const processarLembretesSchema = z.object({ dryRun: z.boolean().optional() }).strict();
export const listarLembretesSchema = z.object({ aulaId: idSchema.optional() }).strict();
