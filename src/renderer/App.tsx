import { useEffect, useState } from 'react';
import type { ErroApp } from '../shared/tipos';
import { ErrorState, Sidebar, Topbar } from './components';
import { useSessao } from './hooks/useSessao';
import { api } from './lib/clienteApi';
import { mensagemAmigavel } from './lib/erros';
import { ehTela, ITENS_NAVEGACAO, TELA_INICIAL, type Tela } from './lib/navegacao';
import { AlunosPage } from './pages/AlunosPage';
import { AulasPage } from './pages/AulasPage';
import { DashboardPage } from './pages/DashboardPage';
import { EmprestimosPage } from './pages/EmprestimosPage';
import { InstrumentosEstudoPage } from './pages/InstrumentosEstudoPage';
import { InstrumentosPage } from './pages/InstrumentosPage';
import { LembretesPage } from './pages/LembretesPage';
import { LoginPage } from './pages/LoginPage';
import { MatriculasPage } from './pages/MatriculasPage';
import { MensalidadesPage } from './pages/MensalidadesPage';
import { PagamentosPage } from './pages/PagamentosPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { ProdutosPage } from './pages/ProdutosPage';
import { ProfessoresPage } from './pages/ProfessoresPage';
import { TraducaoPage } from './pages/TraducaoPage';
import { TurmasPage } from './pages/TurmasPage';
import styles from './App.module.css';

const ROTULOS: Record<Tela, string> = {
  dashboard: 'Dashboard',
  alunos: 'Alunos',
  professores: 'Professores',
  instrumentos: 'Instrumentos físicos',
  instrumentosEstudo: 'Instrumentos de estudo',
  turmas: 'Turmas',
  matriculas: 'Matrículas',
  aulas: 'Aulas',
  mensalidades: 'Mensalidades',
  pagamentos: 'Pagamentos',
  produtos: 'Produtos e cotação',
  emprestimos: 'Empréstimos',
  traducao: 'Tradução',
  lembretes: 'Lembretes',
  configuracoes: 'Configurações / sobre'
};

export function App(): React.JSX.Element {
  const { usuario, definirUsuario } = useSessao();
  const [carregandoSessao, setCarregandoSessao] = useState(true);
  const [erroSessao, setErroSessao] = useState<ErroApp | undefined>(undefined);
  const [tela, setTela] = useState<Tela>(TELA_INICIAL);

  useEffect(() => {
    let ativo = true;
    async function hidratar(): Promise<void> {
      setCarregandoSessao(true);
      setErroSessao(undefined);
      const resposta = await api.auth.sessao();
      if (!ativo) {
        return;
      }
      if (resposta.ok) {
        definirUsuario(resposta.dados ?? undefined);
      } else {
        setErroSessao(resposta.erro);
      }
      setCarregandoSessao(false);
    }
    void hidratar();
    return () => {
      ativo = false;
    };
  }, [definirUsuario]);

  async function sair(): Promise<void> {
    await api.auth.logout();
    definirUsuario(undefined);
    setTela(TELA_INICIAL);
  }

  if (erroSessao) {
    return (
      <main className={styles.central}>
        <ErrorState
          mensagem={mensagemAmigavel(erroSessao)}
          onTentarNovamente={() => {
            setErroSessao(undefined);
            setCarregandoSessao(true);
            void api.auth.sessao().then((resposta) => {
              if (resposta.ok) {
                definirUsuario(resposta.dados ?? undefined);
                setErroSessao(undefined);
              } else {
                setErroSessao(resposta.erro);
              }
              setCarregandoSessao(false);
            });
          }}
        />
      </main>
    );
  }

  if (carregandoSessao) {
    return <main className={styles.central}>Consultando sessão…</main>;
  }

  if (!usuario) {
    return <LoginPage />;
  }

  function conteudo(): React.JSX.Element {
    switch (tela) {
      case 'dashboard':
        return <DashboardPage onNavegar={setTela} />;
      case 'alunos':
        return <AlunosPage />;
      case 'professores':
        return <ProfessoresPage />;
      case 'instrumentos':
        return <InstrumentosPage />;
      case 'instrumentosEstudo':
        return <InstrumentosEstudoPage />;
      case 'turmas':
        return <TurmasPage />;
      case 'matriculas':
        return <MatriculasPage />;
      case 'aulas':
        return <AulasPage />;
      case 'mensalidades':
        return <MensalidadesPage />;
      case 'pagamentos':
        return <PagamentosPage />;
      case 'produtos':
        return <ProdutosPage />;
      case 'emprestimos':
        return <EmprestimosPage />;
      case 'lembretes':
        return <LembretesPage />;
      case 'traducao':
        return <TraducaoPage />;
      default:
        return <PlaceholderPage titulo={ROTULOS[tela]} />;
    }
  }

  return (
    <div className={styles.shell}>
      <Sidebar
        itens={ITENS_NAVEGACAO}
        perfil={usuario.perfil}
        ativo={tela}
        onNavegar={(id) => {
          if (ehTela(id)) {
            setTela(id);
          }
        }}
      />
      <main className={styles.principal}>
        <Topbar usuario={usuario} onSair={() => void sair()} />
        <div className={styles.pagina}>{conteudo()}</div>
      </main>
    </div>
  );
}
