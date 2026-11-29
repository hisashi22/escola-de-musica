import type { CriarMatriculaInput, MatriculaDTO } from '../../shared/tipos';
import { Badge, Input, Select, type Coluna } from '../components';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import { useLista } from '../hooks/useLista';
import { api } from '../lib/clienteApi';
import { formatoData, isoLocal } from '../lib/formato';
import { opcoesDe } from '../lib/opcoes';

const carregarAlunos = (): ReturnType<typeof api.aluno.listar> => api.aluno.listar({});
const carregarTurmas = (): ReturnType<typeof api.turma.listar> => api.turma.listar({});
const carregarInstrumentos = (): ReturnType<typeof api.instrumentoEstudo.listar> =>
  api.instrumentoEstudo.listar({});

function vazio(): CriarMatriculaInput {
  return {
    alunoId: 0,
    turmaId: 0,
    instrumentoEstudoId: 0,
    dataMatricula: isoLocal()
  };
}

function paraEdicao(matricula: MatriculaDTO): CriarMatriculaInput {
  return {
    alunoId: matricula.alunoId,
    turmaId: matricula.turmaId,
    instrumentoEstudoId: matricula.instrumentoEstudoId,
    dataMatricula: matricula.dataMatricula
  };
}

interface FormularioProps extends CamposFormulario<CriarMatriculaInput> {
  alunos: ReturnType<typeof opcoesDe>;
  turmas: ReturnType<typeof opcoesDe>;
  instrumentos: ReturnType<typeof opcoesDe>;
}

function Formulario({
  valores,
  alterar,
  erros,
  alunos,
  turmas,
  instrumentos
}: FormularioProps): React.JSX.Element {
  return (
    <>
      <Select
        id="matricula-aluno"
        label="Aluno"
        value={valores.alunoId ? String(valores.alunoId) : ''}
        onChange={(v) => alterar('alunoId', Number(v))}
        opcoes={alunos}
        erro={erros.alunoId}
        required
      />
      <Select
        id="matricula-turma"
        label="Turma"
        value={valores.turmaId ? String(valores.turmaId) : ''}
        onChange={(v) => alterar('turmaId', Number(v))}
        opcoes={turmas}
        erro={erros.turmaId}
        required
      />
      <Select
        id="matricula-instrumento"
        label="Instrumento de estudo"
        value={valores.instrumentoEstudoId ? String(valores.instrumentoEstudoId) : ''}
        onChange={(v) => alterar('instrumentoEstudoId', Number(v))}
        opcoes={instrumentos}
        erro={erros.instrumentoEstudoId}
        required
      />
      <Input
        id="matricula-data"
        label="Data da matrícula"
        type="date"
        value={valores.dataMatricula}
        onChange={(v) => alterar('dataMatricula', v)}
        erro={erros.dataMatricula}
        required
      />
    </>
  );
}

export function MatriculasPage(): React.JSX.Element {
  const alunos = useLista(carregarAlunos);
  const turmas = useLista(carregarTurmas);
  const instrumentos = useLista(carregarInstrumentos);
  const nomeAluno = new Map(alunos.itens.map((a) => [a.id, a.nome]));
  const nomeTurma = new Map(turmas.itens.map((t) => [t.id, t.nome]));
  const nomeInstrumento = new Map(instrumentos.itens.map((i) => [i.id, i.nome]));

  const colunas: readonly Coluna<MatriculaDTO>[] = [
    {
      chave: 'aluno',
      titulo: 'Aluno',
      renderizar: (m) => <strong>{nomeAluno.get(m.alunoId) ?? `ID ${m.alunoId}`}</strong>,
      ordenarPor: (m) => nomeAluno.get(m.alunoId) ?? ''
    },
    {
      chave: 'turma',
      titulo: 'Turma',
      renderizar: (m) => nomeTurma.get(m.turmaId) ?? `ID ${m.turmaId}`
    },
    {
      chave: 'instrumento',
      titulo: 'Instrumento',
      renderizar: (m) => nomeInstrumento.get(m.instrumentoEstudoId) ?? `ID ${m.instrumentoEstudoId}`
    },
    {
      chave: 'data',
      titulo: 'Matriculado em',
      renderizar: (m) => formatoData(m.dataMatricula),
      ordenarPor: (m) => m.dataMatricula
    },
    {
      chave: 'situacao',
      titulo: 'Situação',
      renderizar: (m) => <Badge texto={m.ativa ? 'Ativa' : 'Arquivada'} tom={m.ativa ? 'sucesso' : 'neutro'} />
    }
  ];

  return (
    <CrudPage<MatriculaDTO, CriarMatriculaInput>
      titulo="Matrículas"
      subtitulo="Vínculo entre aluno, turma e instrumento de estudo."
      rotuloItem={(m) => nomeAluno.get(m.alunoId) ?? `Matrícula #${m.id}`}
      api={api.matricula}
      colunas={colunas}
      chave={(m) => m.id}
      pesquisavel={(m) => `${nomeAluno.get(m.alunoId) ?? ''} ${nomeTurma.get(m.turmaId) ?? ''}`}
      valoresParaCriar={vazio}
      valoresParaEditar={paraEdicao}
      renderizarFormulario={(campos) => (
        <Formulario
          {...campos}
          alunos={opcoesDe(alunos.itens, (a) => a.nome)}
          turmas={opcoesDe(turmas.itens, (t) => t.nome)}
          instrumentos={opcoesDe(instrumentos.itens, (i) => i.nome)}
        />
      )}
      acoes={{ criar: 'gerenciarAulas', excluir: 'excluirEstrutura' }}
      rotuloExcluir="Arquivar"
      mensagemExcluir={(m) =>
        `Arquivar a matrícula de \"${nomeAluno.get(m.alunoId) ?? 'aluno'}\" na turma \"${nomeTurma.get(m.turmaId) ?? 'turma'}\"?`
      }
      placeholderBusca="Buscar por aluno ou turma…"
    />
  );
}
