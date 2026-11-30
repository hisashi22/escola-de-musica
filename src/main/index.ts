import { app, BrowserWindow } from 'electron';
import { criarJanela } from './app/criarJanela';
import { carregarAmbiente } from './config/ambiente';
import { abrirBanco, fecharBanco } from './db/conexao';
import { Migrador } from './db/migrador';
import { criarIntegracoes } from './integracoes';
import { registrarHandlers } from './ipc/registrarHandlers';
import { logger } from './seguranca/logger';
import { GerenciadorSessoes } from './seguranca/sessao';
import { Servicos } from './services';
import { relogioDoSistema } from './services/relogio';

function inicializar(): void {
  let ambiente;
  try {
    ambiente = carregarAmbiente();
  } catch (erro: unknown) {
    logger.error('Falha na configuração inicial', erro);
    app.exit(1);
    return;
  }

  const banco = abrirBanco(ambiente.APP_DB_PATH);
  logger.info('Banco SQLite aberto', { caminho: ambiente.APP_DB_PATH, nodeEnv: ambiente.NODE_ENV });

  const quantidade = new Migrador(banco).aplicar();
  logger.info('Migrations verificadas', { aplicadasAgora: quantidade });

  const integracoes = criarIntegracoes(ambiente, relogioDoSistema);
  logger.info('Adaptadores de API prontos', {
    provedores: ['ViaCEP', 'Frankfurter', 'MyMemory', 'Telegram'],
    dryRun: ambiente.LEMBRETE_DRY_RUN
  });
  if (!ambiente.LEMBRETE_DRY_RUN && !ambiente.TELEGRAM_BOT_TOKEN) {
    logger.warn('TELEGRAM_BOT_TOKEN ausente: lembretes reais falharão até configurá-lo');
  }

  const servicos = new Servicos(banco, {
    bcryptRounds: ambiente.BCRYPT_ROUNDS,
    relogio: relogioDoSistema,
    integracoes,
    maxTentativasLembrete: ambiente.LEMBRETE_MAX_TENTATIVAS,
    dryRunLembrete: ambiente.LEMBRETE_DRY_RUN
  });
  logger.info('Services instanciados', { quantidade: 16 });

  const sessoes = new GerenciadorSessoes({
    autenticacao: servicos.autenticacao,
    usuarios: servicos.repositorios.usuarios
  });
  logger.info('Sessão e RBAC prontos', { limiteTentativas: 5, janelaMinutos: 15 });

  registrarHandlers(servicos, sessoes);

  const executarRetencao = (): void => {
    try {
      const resumo = servicos.retencao.executar();
      if (resumo.alunosAnonimizados > 0 || resumo.lembretesExcluidos > 0) {
        logger.info('Job de retenção executado', { ...resumo });
      }
    } catch (erro: unknown) {
      logger.error('Falha no job de retenção', erro);
    }
  };
  executarRetencao();
  const intervaloRetencao = setInterval(executarRetencao, 24 * 60 * 60 * 1000);
  logger.info('Job de retenção ativo', { periodicidade: 'diária' });

  const intervalo = setInterval(() => {
    servicos.lembretes
      .processarAmanha()
      .then((resumo) => {
        if (resumo.processadas > 0 || resumo.falhas > 0) {
          logger.info('Agendador de lembretes executado', { ...resumo });
        }
      })
      .catch((erro: unknown) => logger.error('Falha no agendador de lembretes', erro));
  }, ambiente.LEMBRETE_INTERVALO_MINUTOS * 60 * 1000);
  logger.info('Agendador de lembretes ativo', {
    intervaloMinutos: ambiente.LEMBRETE_INTERVALO_MINUTOS
  });

  app.whenReady().then(
    () => {
      criarJanela();
      logger.info('Aplicação pronta (fundação)');
    },
    (erro: unknown) => {
      logger.error('Falha ao iniciar a janela', erro);
      app.exit(1);
    }
  );

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      criarJanela();
    }
  });

  app.on('before-quit', () => {
    clearInterval(intervalo);
    clearInterval(intervaloRetencao);
    fecharBanco(banco);
    logger.info('Agendadores parados e banco SQLite fechado');
  });
}

inicializar();
