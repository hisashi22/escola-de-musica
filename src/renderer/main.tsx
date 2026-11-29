import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ProvedorSessao } from './hooks/useSessao';
import './styles/global.css';

const elemento = document.getElementById('root');
if (!elemento) {
  throw new Error('Elemento #root não encontrado no documento');
}

createRoot(elemento).render(
  <ProvedorSessao>
    <App />
  </ProvedorSessao>
);
