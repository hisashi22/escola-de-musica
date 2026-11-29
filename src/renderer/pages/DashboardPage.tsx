import { useEffect, useMemo } from 'react';
import type { TurmaDTO } from '../../shared/tipos';
import { Badge, Card, EmptyState, ErrorState, SectionTitle, StatCard } from '../components';
import { useApi, type EstadoApi } from '../hooks/useApi';
import { useSessao } from '../hooks/useSessao';
import { api } from '../lib/clienteApi';
import { tomStatusAula } from '../lib/badges';
import { mensagemAmigavel } from '../lib/erros';
import { formatoData, formatoHora, isoLocal } from '../lib/formato';
import type { Tela } from '../lib/navegacao';
import styles from './DashboardPage.module.css';

const carregarAlunos = (): ReturnType<typeof api.aluno.listar> => api.aluno.listar({ ativo: true });
const carregarAtrasadas = (): ReturnType<typeof api.mensalidade.listarAtrasadas> =>
  api.mensalidade.listarAtrasadas({});
const carregarAbertos = (): ReturnType<typeof api.emprestimo.listarAbertos> =>
  api.emprestimo.listarAbertos();
const carregarAulas = (): ReturnType<typeof api.aula.listar> => api.aula.listar({});
const carregarTurmas = (): ReturnType<typeof api.turma.listar> => api.turma.listar({});
const carregarProfessores = (): ReturnType<typeof api.professor.listar> => api.professor.listar({});

type EstadoVisual = 'carregando' | 'vazio' | 'erro' | 'pronto';

function estadoVisual<T>(estado: EstadoApi<T>): EstadoVisual {
  if (estado.estado === 'pronto') {
    return Array.isArray(estado.dados) && estado.dados.length === 0 ? 'vazio' : 'pronto';
  }
  return estado.estado === 'idle' ? 'carregando' : estado.estado;
}

function erroVisual<T>(estado: EstadoApi<T>): string | undefined {
  return estado.estado === 'erro' ? mensagemAmigavel(estado.erro) : undefined;
}

function quantidade<T>(estado: EstadoApi<T>): number {
  return estado.estado === 'pronto' && Array.isArray(estado.dados) ? estado.dados.length : 0;
}

export interface DashboardPageProps {
  onNavegar: (tela: Tela) => void;
}

export function DashboardPage({ onNavegar }: DashboardPageProps): React.JSX.Element {
  const { usuario } = useSessao();
  const alunos = useApi(carregarAlunos);
  const atrasadas = useApi(carregarAtrasadas);
  const abertos = useApi(carregarAbertos);
  const aulas = useApi(carregarAulas);
  const turmas = useApi(carregarTurmas);
  const professores = useApi(carregarProfessores);

  useEffect(() => {
    void alunos.executar();
    void atrasadas.executar();
    void abertos.executar();
    void aulas.executar();
    void turmas.executar();
    void professores.executar();
  }, [alunos.executar, atrasadas.executar, abertos.executar, aulas.executar, turmas.executar, professores.executar]);

  const turmaPorId = useMemo(() => {
    const mapa = new Map<number, TurmaDTO>();
    if (turmas.estado.estado === 'pronto') {
      for (const turma of turmas.estado.dados) {
        mapa.set(turma.id, turma);
      }
    }
    return mapa;
  }, [turmas.estado]);

  const nomeProfessor = useMemo(() => {
    const mapa = new Map<number, string>();
    if (professores.estado.estado === 'pronto') {
      for (const professor of professores.estado.dados) {
        mapa.set(professor.id, professor.nome);
      }
    }
    return mapa;
  }, [professores.estado]);

  const proximas = useMemo(() => {
    if (aulas.estado.estado !== 'pronto') {
      return [];
    }
    const hoje = isoLocal();
    const limite = isoLocal(14);
    return aulas.estado.dados
      .filter((aula) => aula.data.slice(0, 10) >= hoje && aula.data.slice(0, 10) <= limite)
      .sort((a, b) => `${a.data}${a.horario}`.localeCompare(`${b.data}${b.horario}`))
      .slice(0, 8);
  }, [aulas.estado]);

  const aulasHoje = proximas.filter((aula) => aula.data.slice(0, 10) === isoLocal()).length;
  const aulasAmanha = proximas.filter((aula) => aula.data.slice(0, 10) === isoLocal(1)).length;

  return (
    <>
      <SectionTitle
        titulo="Dashboard"
        subtitulo={`Bem-vinda de volta, ${usuario?.nome ?? 'usuária'}. Veja o que precisa de atenção hoje.`}
      />

      <div className={styles.cards}>
        <StatCard
          titulo="Alunos ativos"
          valor={quantidade(alunos.estado)}
          descricao="Cadastros em dia na escola"
          estado={estadoVisual(alunos.estado)}
          mensagemErro={erroVisual(alunos.estado)}
          onTentarNovamente={() => void alunos.executar()}
          clicavel
          onClick={() => onNavegar('alunos')}
        />
        <StatCard
          titulo="Mensalidades em atraso"
          valor={quantidade(atrasadas.estado)}
          descricao="Pendências apontadas pelo financeiro"
          estado={estadoVisual(atrasadas.estado)}
          mensagemErro={erroVisual(atrasadas.estado)}
          onTentarNovamente={() => void atrasadas.executar()}
          clicavel
          onClick={() => onNavegar('mensalidades')}
        />
        <StatCard
          titulo="Instrumentos emprestados"
          valor={quantidade(abertos.estado)}
          descricao="Saídas ainda sem devolução"
          estado={estadoVisual(abertos.estado)}
          mensagemErro={erroVisual(abertos.estado)}
          onTentarNovamente={() => void abertos.executar()}
          clicavel
          onClick={() => onNavegar('emprestimos')}
        />
        <StatCard
          titulo="Aulas hoje"
          valor={aulasHoje}
          descricao="Agendadas para hoje"
          estado={estadoVisual(aulas.estado)}
          mensagemErro={erroVisual(aulas.estado)}
          onTentarNovamente={() => void aulas.executar()}
          clicavel
          onClick={() => onNavegar('aulas')}
        />
        <StatCard
          titulo="Aulas amanhã"
          valor={aulasAmanha}
          descricao="Já agendadas no caderno"
          estado={estadoVisual(aulas.estado)}
          mensagemErro={erroVisual(aulas.estado)}
          onTentarNovamente={() => void aulas.executar()}
          clicavel
          onClick={() => onNavegar('aulas')}
        />
      </div>

      <Card titulo="Próximas aulas" acao={<button type="button" onClick={() => onNavegar('aulas')}>Ver grade</button>}>
        {aulas.estado.estado === 'carregando' || aulas.estado.estado === 'idle' ? (
          <p className={styles.aveiso}>Carregando aulas…</p>
        ) : aulas.estado.estado === 'erro' ? (
          <ErrorState
            mensagem={erroVisual(aulas.estado) ?? 'Não foi possível carregar as aulas.'}
            onTentarNovamente={() => void aulas.executar()}
          />
        ) : proximas.length === 0 ? (
          <EmptyState
            titulo="Nenhuma aula nos próximos 14 dias"
            descricao="Quando uma aula for agendada, ela aparece aqui."
            acao={<button type="button" onClick={() => onNavegar('aulas')}>Abrir aulas</button>}
          />
        ) : (
          <ul className={styles.lista}>
            {proximas.map((aula) => {
              const turma = turmaPorId.get(aula.turmaId);
              const professor = turma ? nomeProfessor.get(turma.professorId) : undefined;
              return (
                <li key={aula.id} className={styles.item}>
                  <div>
                    <strong>
                      {formatoData(aula.data)} · {formatoHora(aula.horario)}
                    </strong>
                    <span>{turma ? turma.nome : `Turma #${aula.turmaId}`}</span>
                  </div>
                  <span>{professor ?? 'Professor não informado'}</span>
                  <Badge
                    texto={aula.status}
                    tom={tomStatusAula(aula.status)}
                    title="Status da aula"
                  />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
