import { describe, expect, it, vi } from 'vitest';
import { ErroDeDominio, responderAsync } from '../src/main/erros';
import type { Integracoes, ServicoMensageria } from '../src/main/integracoes/contratos';
import { criarAdaptadorCotacao } from '../src/main/integracoes/frankfurter';
import {
  ClienteHttp,
  type FuncaoFetch,
  type RespostaHttpBruta,
  urlSegura
} from '../src/main/integracoes/http';
import { criarAdaptadorTraducao } from '../src/main/integracoes/mymemory';
import { criarAdaptadorMensageria } from '../src/main/integracoes/telegram';
import { criarAdaptadorCep } from '../src/main/integracoes/viacep';
import {
  criarAluno,
  criarAmbiente,
  criarProfessor,
  criarTurma,
  instrumentoEstudoId,
  relogioFixo
} from './auxiliares';

const SEM_ESPERA = async (): Promise<void> => {};

function resposta(
  status: number,
  corpo: unknown,
  headers: Record<string, string> = {}
): RespostaHttpBruta {
  const normalizados: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(headers)) {
    normalizados[chave.toLowerCase()] = valor;
  }
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (nome: string) => normalizados[nome.toLowerCase()] ?? null },
    json: async () => corpo
  };
}

function cliente(fetchImpl: FuncaoFetch, esperar = SEM_ESPERA): ClienteHttp {
  return new ClienteHttp({ fetchImpl, esperar, agoraMs: () => 1000 });
}

async function codigo(executar: () => Promise<unknown>) {
  const resultado = await responderAsync(executar);
  return resultado.ok ? undefined : resultado.erro;
}

function indisponivel(nome: string) {
  return {
    nome,
    executar: () => {
      throw new ErroDeDominio('CONFIGURACAO', `${nome} não configurado no teste`);
    }
  };
}

function integracoesComMensageria(mensageria: ServicoMensageria): Integracoes {
  return {
    cep: indisponivel('ViaCEP'),
    cotacao: indisponivel('Frankfurter'),
    traducao: indisponivel('MyMemory'),
    mensageria
  };
}

describe('política HTTP comum', () => {
  it('mascara token e query antes de logar', () => {
    expect(urlSegura('https://api.telegram.org/bot123:ABC/sendMessage?x=1')).toBe(
      'https://api.telegram.org/bot[REDACTED]/sendMessage'
    );
  });

  it('faz retry em 5xx e não repete 4xx', async () => {
    const fetchImpl = vi
      .fn<FuncaoFetch>()
      .mockResolvedValueOnce(resposta(500, { erro: 'temporario' }))
      .mockResolvedValueOnce(resposta(200, { ok: true }));
    const http = cliente(fetchImpl);

    const resultado = await http.executar({
      integracao: 'Teste',
      url: 'https://api.test/endpoint',
      timeoutMs: 1000
    });
    expect(resultado.status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    const fetch4xx = vi.fn<FuncaoFetch>().mockResolvedValue(resposta(400, { erro: 'ruim' }));
    const erro = await codigo(() =>
      cliente(fetch4xx).executar({
        integracao: 'Teste',
        url: 'https://api.test/endpoint',
        timeoutMs: 1000
      })
    );
    expect(erro?.codigo).toBe('API_EXTERNA');
    expect(fetch4xx).toHaveBeenCalledTimes(1);
  });

  it('respeita retry-after e esgota as tentativas em 429', async () => {
    const esperar = vi.fn(SEM_ESPERA);
    const fetchImpl = vi
      .fn<FuncaoFetch>()
      .mockResolvedValue(resposta(429, {}, { 'Retry-After': '1' }));
    const http = cliente(fetchImpl, esperar);

    const erro = await codigo(() =>
      http.executar({ integracao: 'Teste', url: 'https://api.test/endpoint', timeoutMs: 1000 })
    );
    expect(erro?.codigo).toBe('LIMITE_API');
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(esperar).toHaveBeenCalledWith(1000);
  });

  it('mapeia timeout e JSON inválido', async () => {
    const abortado = Object.assign(new Error('abort'), { name: 'AbortError' });
    const erro = await codigo(() =>
      cliente(vi.fn<FuncaoFetch>().mockRejectedValue(abortado)).executar({
        integracao: 'Teste',
        url: 'https://api.test/endpoint',
        timeoutMs: 1000
      })
    );
    expect(erro?.codigo).toBe('TIMEOUT');

    const quebrado = resposta(200, {});
    quebrado.json = async () => {
      throw new Error('JSON inválido');
    };
    const erroJson = await codigo(() =>
      cliente(vi.fn<FuncaoFetch>().mockResolvedValue(quebrado)).executar({
        integracao: 'Teste',
        url: 'https://api.test/endpoint',
        timeoutMs: 1000
      })
    );
    expect(erroJson?.codigo).toBe('API_EXTERNA');
  });
});

describe('ViaCEP', () => {
  function adaptador(fetchImpl: FuncaoFetch) {
    return criarAdaptadorCep({
      baseUrl: 'https://viacep.com.br/ws',
      timeoutMs: 1000,
      cliente: cliente(fetchImpl),
      agoraMs: () => 1000
    });
  }

  it('preenche o endereço e reusa o cache por 24h', async () => {
    const fetchImpl = vi.fn<FuncaoFetch>().mockResolvedValue(
      resposta(200, {
        cep: '01001-000',
        logradouro: 'Praça da Sé',
        bairro: 'Sé',
        localidade: 'São Paulo',
        uf: 'SP'
      })
    );
    const cep = adaptador(fetchImpl);

    const endereco = await cep.executar({ cep: '01001-000' });
    expect(endereco).toEqual({
      cep: '01001000',
      logradouro: 'Praça da Sé',
      bairro: 'Sé',
      cidade: 'São Paulo',
      uf: 'SP'
    });
    expect(await cep.executar({ cep: '01001000' })).toEqual(endereco);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('valida o CEP antes de chamar a API', async () => {
    const fetchImpl = vi.fn<FuncaoFetch>();
    const erro = await codigo(() => adaptador(fetchImpl).executar({ cep: '12a' }));
    expect(erro?.codigo).toBe('VALIDATION_ERROR');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('trata erro true e erro "true" como CEP inexistente', async () => {
    for (const valor of [true, 'true']) {
      const fetchImpl = vi.fn<FuncaoFetch>().mockResolvedValue(resposta(200, { erro: valor }));
      const erro = await codigo(() => adaptador(fetchImpl).executar({ cep: '99999999' }));
      expect(erro?.codigo).toBe('API_EXTERNA');
      expect(erro?.mensagem).toBe('CEP não encontrado.');
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });

  it('falha sem gravar nada quando a rede cai', async () => {
    const fetchImpl = vi.fn<FuncaoFetch>().mockRejectedValue(new Error('ECONNREFUSED'));
    const erro = await codigo(() => adaptador(fetchImpl).executar({ cep: '01001000' }));
    expect(erro?.codigo).toBe('API_EXTERNA');
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('rejeita payload inesperado da API', async () => {
    const fetchImpl = vi.fn<FuncaoFetch>().mockResolvedValue(resposta(200, { logradouro: 10 }));
    const erro = await codigo(() => adaptador(fetchImpl).executar({ cep: '01001000' }));
    expect(erro?.codigo).toBe('API_EXTERNA');
  });
});

describe('Frankfurter e precificação', () => {
  function adaptador(fetchImpl: FuncaoFetch) {
    return criarAdaptadorCotacao({
      baseUrl: 'https://api.frankfurter.dev/v2',
      timeoutMs: 1000,
      cliente: cliente(fetchImpl),
      agoraMs: () => 1000
    });
  }

  it('converte a taxa para micros e guarda a fonte', async () => {
    const fetchImpl = vi.fn<FuncaoFetch>().mockResolvedValue(
      resposta(200, { date: '2026-11-28', base: 'USD', quote: 'BRL', rate: 5.6826 })
    );
    const cotacao = adaptador(fetchImpl);

    const dados = await cotacao.executar({ moedaOrigem: 'USD', moedaDestino: 'BRL' });
    expect(dados).toEqual({
      moedaOrigem: 'USD',
      moedaDestino: 'BRL',
      taxaMicros: 5682600,
      data: '2026-11-28',
      fonte: 'frankfurter'
    });
    expect(await cotacao.executar({ moedaOrigem: 'USD', moedaDestino: 'BRL' })).toEqual(dados);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('barra taxa em string e par de moedas inválido', async () => {
    const fetchImpl = vi.fn<FuncaoFetch>().mockResolvedValue(
      resposta(200, { date: '2026-11-28', base: 'USD', quote: 'BRL', rate: '5.68' })
    );
    const erro = await codigo(() =>
      adaptador(fetchImpl).executar({ moedaOrigem: 'USD', moedaDestino: 'BRL' })
    );
    expect(erro?.codigo).toBe('API_EXTERNA');

    const erroSchema = await codigo(() =>
      adaptador(vi.fn<FuncaoFetch>()).executar({
        moedaOrigem: 'EUR',
        moedaDestino: 'BRL'
      } as unknown as { moedaOrigem: 'USD'; moedaDestino: 'BRL' })
    );
    expect(erroSchema?.codigo).toBe('VALIDATION_ERROR');
  });

  it('aplica a cotação ao produto com auditoria', async () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-28'));
    try {
      const produto = servicos.produtos.criar({
        nome: 'Violão importado',
        precoUsdCents: 1000,
        margemBps: 100,
        estoque: 2
      });
      const fetchImpl = vi.fn<FuncaoFetch>().mockResolvedValue(
        resposta(200, { date: '2026-11-28', base: 'USD', quote: 'BRL', rate: 5.6826 })
      );

      const atualizado = await servicos.produtos.aplicarCotacao(
        { id: produto.id },
        adaptador(fetchImpl)
      );
      expect(atualizado.cotacaoUsdBrlMicros).toBe(5682600);
      expect(atualizado.cotacaoFonte).toBe('frankfurter');
      expect(atualizado.cotacaoData).toBe('2026-11-28');
      expect(atualizado.precoBrlCents).toBe(5739);
    } finally {
      fechar();
    }
  });

  it('não altera o produto se a API estiver fora', async () => {
    const { servicos, fechar } = criarAmbiente(relogioFixo('2026-11-28'));
    try {
      const produto = servicos.produtos.criar({
        nome: 'Teclado importado',
        precoUsdCents: 1000,
        estoque: 1
      });
      const fetchImpl = vi.fn<FuncaoFetch>().mockRejectedValue(new Error('ECONNREFUSED'));
      const erro = await codigo(() =>
        servicos.produtos.aplicarCotacao({ id: produto.id }, adaptador(fetchImpl))
      );
      expect(erro?.codigo).toBe('API_EXTERNA');
      expect(servicos.produtos.obter(produto.id).cotacaoUsdBrlMicros).toBeUndefined();
      expect(servicos.produtos.obter(produto.id).precoBrlCents).toBeUndefined();
    } finally {
      fechar();
    }
  });
});

describe('MyMemory', () => {
  function adaptador(fetchImpl: FuncaoFetch) {
    return criarAdaptadorTraducao({
      baseUrl: 'https://api.mymemory.translated.net',
      timeoutMs: 1000,
      emailContato: '',
      cliente: cliente(fetchImpl)
    });
  }

  it('traduz e avisa sobre conferência humana', async () => {
    const fetchImpl = vi.fn<FuncaoFetch>().mockResolvedValue(
      resposta(200, {
        responseData: { translatedText: '  Hello  ' },
        responseStatus: 200,
        matches: [{ quality: 0.9 }]
      })
    );
    const dados = await adaptador(fetchImpl).executar({
      texto: 'Olá',
      idiomaOrigem: 'pt',
      idiomaDestino: 'en'
    });

    expect(dados.textoTraduzido).toBe('Hello');
    expect(dados.confianca).toBe(0.9);
    expect(dados.aviso).toContain('confira');
    const url = fetchImpl.mock.calls.at(0)?.[0];
    expect(url).toContain('langpair=pt%7Cen');
    expect(url).toContain('mt=1');
  });

  it('detecta cota esgotada mesmo com HTTP 200', async () => {
    const comFlag = vi.fn<FuncaoFetch>().mockResolvedValue(
      resposta(200, { responseData: { translatedText: 'x' }, responseStatus: 200, quotaFinished: true })
    );
    expect(
      (await codigo(() =>
        adaptador(comFlag).executar({
          texto: 'andante',
          idiomaOrigem: 'pt',
          idiomaDestino: 'en'
        })
      ))?.codigo
    ).toBe('LIMITE_API');

    const comAviso = vi.fn<FuncaoFetch>().mockResolvedValue(
      resposta(200, {
        responseData: { translatedText: 'MYMEMORY WARNING: QUOTA EXCEEDED' },
        responseStatus: 200
      })
    );
    expect(
      (await codigo(() =>
        adaptador(comAviso).executar({
          texto: 'andante',
          idiomaOrigem: 'pt',
          idiomaDestino: 'en'
        })
      ))?.codigo
    ).toBe('LIMITE_API');
  });

  it('rejeita idiomas iguais sem chamar a API', async () => {
    const fetchImpl = vi.fn<FuncaoFetch>();
    const erro = await codigo(() =>
      adaptador(fetchImpl).executar({
        texto: 'andante',
        idiomaOrigem: 'pt',
        idiomaDestino: 'pt'
      })
    );
    expect(erro?.codigo).toBe('VALIDATION_ERROR');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('Telegram', () => {
  it('dry-run não faz chamada de rede', async () => {
    const fetchImpl = vi.fn<FuncaoFetch>();
    const adaptador = criarAdaptadorMensageria({
      baseUrl: 'https://api.telegram.org',
      token: '123:ABC',
      timeoutMs: 1000,
      dryRun: true,
      cliente: cliente(fetchImpl)
    });
    expect(await adaptador.executar({ chatId: '42', texto: 'Olá' })).toEqual({
      status: 'dry_run'
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sem token e sem dry-run retorna CONFIGURACAO', async () => {
    const adaptador = criarAdaptadorMensageria({
      baseUrl: 'https://api.telegram.org',
      token: '',
      timeoutMs: 1000,
      dryRun: false,
      cliente: cliente(vi.fn<FuncaoFetch>())
    });
    const erro = await codigo(() => adaptador.executar({ chatId: '42', texto: 'Olá' }));
    expect(erro?.codigo).toBe('CONFIGURACAO');
  });

  it('envia texto simples e valida a resposta do bot', async () => {
    const fetchImpl = vi
      .fn<FuncaoFetch>()
      .mockResolvedValue(resposta(200, { ok: true, result: { message_id: 7 } }));
    const adaptador = criarAdaptadorMensageria({
      baseUrl: 'https://api.telegram.org',
      token: '123:ABC',
      timeoutMs: 1000,
      dryRun: false,
      cliente: cliente(fetchImpl)
    });

    expect(await adaptador.executar({ chatId: '42', texto: 'Sua aula é amanhã' })).toEqual({
      status: 'enviado'
    });
    const chamada = fetchImpl.mock.calls.at(0);
    expect(chamada?.[0]).toBe('https://api.telegram.org/bot123:ABC/sendMessage');
    const corpo: unknown = JSON.parse(String(chamada?.[1].body));
    expect(corpo).toEqual({
      chat_id: '42',
      text: 'Sua aula é amanhã',
      disable_web_page_preview: true
    });

    const recusado = vi
      .fn<FuncaoFetch>()
      .mockResolvedValue(resposta(200, { ok: false, description: 'chat not found' }));
    const adaptadorRecusado = criarAdaptadorMensageria({
      baseUrl: 'https://api.telegram.org',
      token: '123:ABC',
      timeoutMs: 1000,
      dryRun: false,
      cliente: cliente(recusado)
    });
    const erro = await codigo(() =>
      adaptadorRecusado.executar({ chatId: '42', texto: 'Sua aula é amanhã' })
    );
    expect(erro?.codigo).toBe('API_EXTERNA');
  });
});

describe('agendador de lembretes', () => {
  function montar(
    mensageria: ServicoMensageria,
    opcoes: { comChat?: boolean; dataAula?: string; dryRun?: boolean } = {}
  ) {
    const ambiente = criarAmbiente(relogioFixo('2026-11-28'), {
      integracoes: integracoesComMensageria(mensageria),
      maxTentativasLembrete: 2,
      dryRunLembrete: opcoes.dryRun ?? true
    });
    const { servicos } = ambiente;
    const professor = criarProfessor(servicos);
    const turma = criarTurma(servicos, professor);
    const aluno = criarAluno(servicos, 'Aluno com chat', opcoes.comChat ?? true);
    const estudo = instrumentoEstudoId(servicos);
    servicos.matriculas.criar({
      alunoId: aluno,
      turmaId: turma,
      instrumentoEstudoId: estudo,
      dataMatricula: '2026-11-28'
    });
    const aula = servicos.aulas.criar({
      turmaId: turma,
      data: opcoes.dataAula ?? '2026-11-29',
      horario: '10:00'
    });
    return { ...ambiente, aula, aluno, turma };
  }

  it('processa aula de amanhã uma única vez em dry-run', async () => {
    const executar = vi
      .fn<ServicoMensageria['executar']>()
      .mockResolvedValue({ status: 'dry_run' });
    const c = montar({ nome: 'Telegram', executar });
    try {
      expect(await c.servicos.lembretes.processarAmanha()).toEqual({
        processadas: 1,
        enviadas: 1,
        falhas: 0,
        puladas: 0,
        dryRun: true
      });
      expect(executar).toHaveBeenCalledTimes(1);

      expect(await c.servicos.lembretes.processarAmanha()).toEqual({
        processadas: 0,
        enviadas: 0,
        falhas: 0,
        puladas: 1,
        dryRun: true
      });
      expect(executar).toHaveBeenCalledTimes(1);

      const registros = c.servicos.lembretes.listar({ aulaId: c.aula.id });
      expect(registros).toHaveLength(1);
      expect(registros[0]).toMatchObject({ status: 'dry_run', tentativas: 1, canal: 'telegram' });
      expect(Object.keys(registros[0] ?? {})).not.toContain('detalhes');
    } finally {
      c.fechar();
    }
  });

  it('pula aluno sem consentimento e aula que não é de amanhã', async () => {
    const executar = vi.fn<ServicoMensageria['executar']>();
    const semChat = montar({ nome: 'Telegram', executar }, { comChat: false });
    const hoje = montar({ nome: 'Telegram', executar }, { dataAula: '2026-11-28' });
    try {
      expect(await semChat.servicos.lembretes.processarAmanha()).toEqual({
        processadas: 0,
        enviadas: 0,
        falhas: 0,
        puladas: 1,
        dryRun: true
      });
      expect(semChat.servicos.lembretes.listar()[0]).toMatchObject({ status: 'pulado' });
      expect(executar).not.toHaveBeenCalled();

      expect(await hoje.servicos.lembretes.processarAmanha()).toEqual({
        processadas: 0,
        enviadas: 0,
        falhas: 0,
        puladas: 0,
        dryRun: true
      });
      expect(executar).not.toHaveBeenCalled();
    } finally {
      semChat.fechar();
      hoje.fechar();
    }
  });

  it('registra falha e tenta de novo até o limite sem duplicar a linha', async () => {
    const executar = vi
      .fn<ServicoMensageria['executar']>()
      .mockRejectedValue(new ErroDeDominio('API_EXTERNA', 'Telegram fora'));
    const c = montar({ nome: 'Telegram', executar });
    try {
      expect((await c.servicos.lembretes.processarAmanha()).falhas).toBe(1);
      expect((await c.servicos.lembretes.processarAmanha()).falhas).toBe(1);
      expect((await c.servicos.lembretes.processarAmanha()).puladas).toBe(1);
      expect(executar).toHaveBeenCalledTimes(2);

      const registros = c.servicos.lembretes.listar();
      expect(registros).toHaveLength(1);
      expect(registros[0]).toMatchObject({ status: 'falhou', tentativas: 2 });
    } finally {
      c.fechar();
    }
  });

  it('respeita o dryRun da chamada e valida o payload', async () => {
    const executar = vi
      .fn<ServicoMensageria['executar']>()
      .mockResolvedValue({ status: 'enviado' });
    const c = montar({ nome: 'Telegram', executar }, { dryRun: true });
    try {
      const resumo = await c.servicos.lembretes.processarAmanha({ dryRun: false });
      expect(resumo.dryRun).toBe(false);
      expect(resumo.enviadas).toBe(1);
      expect(executar.mock.calls.at(0)?.[0]).toMatchObject({ dryRun: false });

      const erro = await codigo(() => c.servicos.lembretes.processarAmanha({ dryRun: 'sim' }));
      expect(erro?.codigo).toBe('VALIDATION_ERROR');
    } finally {
      c.fechar();
    }
  });
});
