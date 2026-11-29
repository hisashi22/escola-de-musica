import React from 'react';
import { createRoot } from 'react-dom/client';
import type { Resposta, UsuarioDTO } from '../shared/tipos';
import './styles/global.css';

/** Placeholder de fundação. As telas reais são da frente da Anna. */
function App(): React.JSX.Element {
  const [mensagem, setMensagem] = React.useState('Consultando sessão...');

  React.useEffect(() => {
    window.api.auth.sessao().then((resposta: Resposta<UsuarioDTO | null>) => {
      if (!resposta.ok) {
        setMensagem(`Erro: ${resposta.erro.mensagem}`);
        return;
      }
      setMensagem(
        resposta.dados ? `Sessão ativa: ${resposta.dados.nome}` : 'Nenhuma sessão iniciada'
      );
    });
  }, []);

  return (
    <main>
      <h1>Escola de Música</h1>
      <p>{mensagem}</p>
      <p>Fundação Electron + TypeScript pronta. Telas e UX: frente da Anna.</p>
    </main>
  );
}

const elemento = document.getElementById('root');
if (!elemento) {
  throw new Error('Elemento #root não encontrado no documento');
}
createRoot(elemento).render(<App />);
