import { describe, expect, it, vi } from 'vitest';
import { ErroDeDominio } from '../src/main/erros';
import type { RegistradorIpc } from '../src/main/ipc/registrarHandlers';
import { registrarHandlers } from '../src/main/ipc/registrarHandlers';
import type {
  Integracoes,
  ServicoCotacao,
  ServicoMensageria,
  ServicoTraducao
} from '../src/main/integracoes/contratos';
import { GerenciadorSessoes } from '../src/main/seguranca/sessao';
import type { Servicos } from '../src/main/services';
import type { OpcoesServicos } from '../src/main/services/contexto';
import { CANAIS } from '../src/shared/canais';
import type { Perfil, Resposta, UsuarioDTO } from '../src/shared/tipos';
import {
  criarAluno,
  criarAmbiente,
  criarProfessor,
  criarTurma,
  instrumentoEstudoId,
  relogioFixo
} from './auxiliares';

type Ouvinte = (evento: unknown, entrada: unknown) => unknown;

function integracoes(parciais: Partial<Integracoes>): Integracoes {
  const indisponivel = (nome: string) => ({
    nome,
    executar: () => {
      throw new Error(`${nome} não configurado no teste`);
    }
  });
  return {
    cep: indisponivel('ViaCEP'),
    cotacao: indisponivel('Frankfurter'),
    traducao: indisponivel('MyMemory'),
    mensageria: indisponivel('Telegram'),
    ...parciais
  };
}

function montar(opcoes: OpcoesServicos = {}) {
  const ambiente = criarAmbiente(relogioFixo('2026-11-28'), opcoes);
  const sessoes = new GerenciadorSessoes({
    autenticacao: ambiente.servicos.autenticacao,
    usuarios: ambiente.servicos.repositorios.usuarios
  });
  const canais = new Map<string, Ouvinte>();
  const registrador: RegistradorIpc = {
    handle: (canal, ouvinte) => canais.set(canal, ouvinte)
  };
  registrarHandlers(ambiente.servicos, sessoes, registrador);
  return { ...ambiente, sessoes, canais };
}

function invocar<T>(
  canais: Map<string, Ouvinte>,
  canal: string,
  entrada: unknown,
  id = 1
): Promise<Resposta<T>> {
  const ouvinte = canais.get(canal);
  if (!ouvinte) {
    throw new Error(`Canal não registrado: ${canal}`);
  }
  return ouvinte({ sender: { id } }, entrada) as Promise<Resposta<T>>;
}

async function codigo(
  canais: Map<string, Ouvinte>,
  canal: string,
  entrada: unknown,
  id = 1
) {
  const resposta = await invocar<unknown>(canais, canal, entrada, id);
  return resposta.ok ? undefined : resposta.erro.codigo;
}

function criarUsuario(servicos: Servicos, perfil: Perfil): number {
  return servicos.usuarios.criar({
    nome: `Usuario ${perfil}`,
    email: `${perfil}@escola.test`,
    perfil,
    ativo: true,
    senha: 'Musica2026!A'
  }).id;
}

async function entrar(canais: Map<string, Ouvinte>, perfil: Perfil, id: number) {
  const resposta = await invocar<UsuarioDTO>(canais, CANAIS.AUTH.LOGIN, {
    email: `${perfil}@escola.test`,
    senha: 'Musica2026!A'
  }, id);
  if (!resposta.ok) {
    throw new Error(`Login falhou: ${resposta.erro.mensagem}`);
  }
}

describe('integrações pelo IPC', () => {
  it('exige sessão antes de consultar o CEP', async () => {
    const cep = { nome: 'ViaCEP fake', executar: vi.fn(async () => ({
      cep: '01001000',
      logradouro: 'Praça da Sé',
      bairro: 'Sé',
      cidade: 'São Paulo',
      uf: 'SP'
    })) };
    const c = montar({ integracoes: integracoes({ cep }) });
    try {
      expect(await codigo(c.canais, CANAIS.CEP.CONSULTAR, { cep: '01001000' })).toBe(
        'NAO_AUTENTICADO'
      );
      criarUsuario(c.servicos, 'admin');
      await entrar(c.canais, 'admin', 1);

      const resposta = await invocar<{ cidade: string }>(c.canais, CANAIS.CEP.CONSULTAR, {
        cep: '01001-000'
      });
      expect(resposta.ok && resposta.dados.cidade).toBe('São Paulo');
      expect(cep.executar).toHaveBeenCalledWith({ cep: '01001000' });
    } finally {
      c.fechar();
    }
  });

  it('devolve erros de payload e de API sem vazar detalhes', async () => {
    const c = montar({
      integracoes: integracoes({
        cep: {
          nome: 'ViaCEP fake',
          executar: vi.fn(async () => {
            throw new ErroDeDominio('API_EXTERNA', 'ViaCEP fora do ar.');
          })
        }
      })
    });
    try {
      criarUsuario(c.servicos, 'admin');
      await entrar(c.canais, 'admin', 1);

      const invalido = await invocar<unknown>(c.canais, CANAIS.CEP.CONSULTAR, { cep: '12a' });
      expect(invalido.ok).toBe(false);
      if (!invalido.ok) {
        expect(invalido.erro.codigo).toBe('VALIDATION_ERROR');
        expect(invalido.erro.detalhes?.['cep']).toBeDefined();
      }

      expect(
        await codigo(c.canais, CANAIS.CEP.CONSULTAR, { cep: '01001000' })
      ).toBe('API_EXTERNA');

      expect(
        await codigo(c.canais, CANAIS.TRADUCAO.TRADUZIR, {
          texto: 'andante',
          idiomaOrigem: 'pt',
          idiomaDestino: 'pt'
        })
      ).toBe('VALIDATION_ERROR');
    } finally {
      c.fechar();
    }
  });

  it('aplica cotação e traduz pelo contrato tipado', async () => {
    const cotacao: ServicoCotacao = {
      nome: 'Frankfurter fake',
      executar: async () => ({
        moedaOrigem: 'USD',
        moedaDestino: 'BRL',
        taxaMicros: 5000000,
        data: '2026-11-28',
        fonte: 'frankfurter'
      })
    };
    const traducao: ServicoTraducao = {
      nome: 'MyMemory fake',
      executar: async () => ({
        textoOriginal: 'Olá',
        textoTraduzido: 'Hello',
        idiomaOrigem: 'pt',
        idiomaDestino: 'en',
        provedor: 'MyMemory',
        aviso: 'Tradução automática: confira.'
      })
    };
    const c = montar({ integracoes: integracoes({ cotacao, traducao }) });
    try {
      criarUsuario(c.servicos, 'admin');
      await entrar(c.canais, 'admin', 1);
      const produto = c.servicos.produtos.criar({
        nome: 'Violão',
        precoUsdCents: 1000,
        estoque: 1
      });

      const atualizado = await invocar<{ cotacaoFonte?: string; precoBrlCents?: number }>(
        c.canais,
        CANAIS.PRODUTO_NEGOCIO.APLICAR_COTACAO,
        { id: produto.id }
      );
      expect(atualizado.ok && atualizado.dados).toMatchObject({
        cotacaoFonte: 'frankfurter',
        precoBrlCents: 5000
      });
      expect(
        await codigo(c.canais, CANAIS.PRODUTO_NEGOCIO.APLICAR_COTACAO, { id: -1 })
      ).toBe('VALIDATION_ERROR');

      const traduzido = await invocar<{ aviso: string; textoTraduzido: string }>(
        c.canais,
        CANAIS.TRADUCAO.TRADUZIR,
        { texto: 'Olá', idiomaOrigem: 'pt', idiomaDestino: 'en' }
      );
      expect(traduzido.ok && traduzido.dados.textoTraduzido).toBe('Hello');
      expect(traduzido.ok && traduzido.dados.aviso).toContain('confira');
    } finally {
      c.fechar();
    }
  });

  it('processa e lista lembretes pelo IPC com RBAC', async () => {
    const enviar = vi
      .fn<ServicoMensageria['executar']>()
      .mockResolvedValue({ status: 'dry_run' });
    const c = montar({
      integracoes: integracoes({ mensageria: { nome: 'Telegram fake', executar: enviar } }),
      dryRunLembrete: true
    });
    try {
      const professor = criarProfessor(c.servicos);
      const turma = criarTurma(c.servicos, professor);
      const aluno = criarAluno(c.servicos, 'Aluno', true);
      const estudo = instrumentoEstudoId(c.servicos);
      c.servicos.matriculas.criar({
        alunoId: aluno,
        turmaId: turma,
        instrumentoEstudoId: estudo,
        dataMatricula: '2026-11-28'
      });
      const aula = c.servicos.aulas.criar({
        turmaId: turma,
        data: '2026-11-29',
        horario: '10:00'
      });

      criarUsuario(c.servicos, 'professor');
      await entrar(c.canais, 'professor', 2);
      expect(
        await codigo(c.canais, CANAIS.LEMBRETE.PROCESSAR_AMANHA, undefined, 2)
      ).toBe('NAO_AUTORIZADO');

      criarUsuario(c.servicos, 'admin');
      await entrar(c.canais, 'admin', 1);
      const resumo = await invocar<{ enviadas: number; puladas: number; dryRun: boolean }>(
        c.canais,
        CANAIS.LEMBRETE.PROCESSAR_AMANHA,
        undefined,
        1
      );
      expect(resumo.ok && resumo.dados).toEqual({
        processadas: 1,
        enviadas: 1,
        falhas: 0,
        puladas: 0,
        dryRun: true
      });
      expect(enviar).toHaveBeenCalledTimes(1);

      const registros = await invocar<Array<Record<string, unknown>>>(
        c.canais,
        CANAIS.LEMBRETE.LISTAR,
        { aulaId: aula.id },
        1
      );
      expect(registros.ok && registros.dados).toHaveLength(1);
      expect(Object.keys(registros.ok ? registros.dados[0] ?? {} : {})).not.toContain('detalhes');
    } finally {
      c.fechar();
    }
  });
});
