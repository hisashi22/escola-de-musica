import { abrirBanco } from '../src/main/db/conexao';
import { Migrador } from '../src/main/db/migrador';
import type { CodigoErro, Resposta } from '../src/shared/tipos';
import { responder } from '../src/main/erros';
import { Servicos } from '../src/main/services';
import type { OpcoesServicos } from '../src/main/services/contexto';
import { relogioDoSistema, type Relogio } from '../src/main/services/relogio';

export interface AmbienteTeste {
  readonly servicos: Servicos;
  fechar(): void;
}

export function relogioFixo(hoje: string, agora = `${hoje}T12:00:00Z`): Relogio {
  return { hoje: () => hoje, agoraIso: () => agora };
}

export function criarAmbiente(
  relogio: Relogio = relogioDoSistema,
  opcoes: OpcoesServicos = {}
): AmbienteTeste {
  const banco = abrirBanco(':memory:');
  new Migrador(banco).aplicar();
  return {
    servicos: new Servicos(banco, { ...opcoes, relogio, bcryptRounds: 4 }),
    fechar: () => banco.close()
  };
}

/** Executa via `responder`, como acontece no IPC, e devolve o código de erro. */
export function codigoDe(executar: () => unknown): CodigoErro | undefined {
  const resposta: Resposta<unknown> = responder(executar);
  return resposta.ok ? undefined : resposta.erro.codigo;
}

export function criarAluno(servicos: Servicos, nome = 'Aluno', comChat = false): number {
  return servicos.alunos.criar({
    nome,
    cep: '01001000',
    logradouro: 'Praça da Sé',
    numero: '10',
    bairro: 'Sé',
    cidade: 'São Paulo',
    uf: 'SP',
    optInLembrete: comChat,
    ...(comChat ? { telegramChatId: '12345' } : {})
  }).id;
}

export function criarProfessor(servicos: Servicos, nome = 'Professor'): number {
  return servicos.professores.criar({ nome, especialidade: 'Piano' }).id;
}

export function criarTurma(
  servicos: Servicos,
  professorId: number,
  capacidade = 5,
  tipo: 'individual' | 'grupo' = 'grupo'
): number {
  return servicos.turmas.criar({
    nome: 'Turma de piano',
    professorId,
    tipo,
    diaSemana: 1,
    horario: '10:00',
    capacidade
  }).id;
}

export function instrumentoEstudoId(servicos: Servicos, nome = 'Piano'): number {
  const encontrado = servicos.repositorios.instrumentosEstudo.listar().find((item) => item.nome === nome);
  if (!encontrado) {
    throw new Error(`Instrumento de estudo ${nome} não encontrado no seed`);
  }
  return encontrado.id;
}

export function criarInstrumento(servicos: Servicos, nome = 'Violão'): number {
  return servicos.instrumentos.criar({ nome, categoria: 'cordas', estado: 'bom' }).id;
}
