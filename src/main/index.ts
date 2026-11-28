import { app, BrowserWindow } from 'electron';
import { criarJanela } from './app/criarJanela';
import { carregarAmbiente } from './config/ambiente';
import { abrirBanco, fecharBanco } from './db/conexao';
import { Migrador } from './db/migrador';
import { registrarHandlers } from './ipc/registrarHandlers';
import { Repositorios } from './repositorios';
import { logger } from './seguranca/logger';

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

  const repositorios = new Repositorios(banco);
  logger.info('Repositórios instanciados', { quantidade: Object.keys(repositorios).length });

  registrarHandlers();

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
    fecharBanco(banco);
    logger.info('Banco SQLite fechado');
  });
}

inicializar();
