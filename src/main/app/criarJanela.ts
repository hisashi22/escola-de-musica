import path from 'node:path';
import { BrowserWindow } from 'electron';

export function criarJanela(): BrowserWindow {
  const janela = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    title: 'Escola de Música',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true
    }
  });

  const urlDeDesenvolvimento = process.env['ELECTRON_RENDERER_URL'];

  if (urlDeDesenvolvimento) {
    void janela.loadURL(urlDeDesenvolvimento);
  } else {
    void janela.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  janela.once('ready-to-show', () => {
    janela.show();
  });

  // Superfície de navegação mínima: nada de abrir URLs externas pela janela do app.
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  janela.webContents.on('will-navigate', (event, url) => {
    if (urlDeDesenvolvimento && url.startsWith(urlDeDesenvolvimento)) {
      return;
    }
    if (!url.startsWith('file://')) {
      event.preventDefault();
    }
  });

  return janela;
}
