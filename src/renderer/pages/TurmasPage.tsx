import type { CriarTurmaInput, TipoTurma, TurmaDTO } from '../../shared/tipos';
import { Badge, Input, Select, type Coluna } from '../components';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import { useLista } from '../hooks/useLista';
import { api } from '../lib/clienteApi';
import { formatoHora, rotuloDiaSemana } from '../lib/formato';
import { idOpcional, opcoesDe } from '../lib/opcoes';

const carregarProfessores = (): ReturnType<typeof api.professor.listar> => api.professor.listar({});
const carregarInstrumentosEstudo = (): ReturnType<typeof api.instrumentoEstudo.listar> =>
  api.instrumentoEstudo.listar({});

const TIPOS: readonly { value: TipoTurma; label: string }[] = [
  { value: 'individual', label: 'Individual' },
  { value: 'grupo', label: 'Grupo' }
];

const DIAS = [1, 2, 3, 4, 5, 6, 7] as const;

function vazio(): CriarTurmaInput {
  return { nome: '', professorId: 0, tipo: 'grupo', diaSemana: 1, horario: '19:00', capacidade: 10 };
}

function paraEdicao(turma: TurmaDTO): CriarTurmaInput {
  return {
    nome: turma.nome,
    professorId: turma.professorId,
    instrumentoEstudoSugeridoId: turma.instrumentoEstudoSugeridoId,
    tipo: turma.tipo,
    diaSemana: turma.diaSemana,
    horario: turma.horario,
    capacidade: turma.capacidade
  };
}

function normalizar(valores: CriarTurmaInput): CriarTurmaInput {
  const resultado = { ...valores };
  if (resultado.instrumentoEstudoSugeridoId === undefined) {
    delete resultado.instrumentoEstudoSugeridoId;
  }
  return resultado;
}

interface FormularioProps extends CamposFormulario<CriarTurmaInput> {
  professores: ReturnType<typeof opcoesDe>;
  instrumentos: ReturnType<typeof opcoesDe>;
}

function Formulario({
  valores,
  alterar,
  erros,
  professores,
  instrumentos
}: FormularioProps): React.JSX.Element {
  return (
    <>
      <Input id="turma-nome" label="Nome" value={valores.nome} onChange={(v) => alterar('nome', v)} erro={erros.nome} required />
      <Select
        id="turma-professor"
        label="Professor"
        value={valores.professorId ? String(valores.professorId) : ''}
        onChange={(v) => alterar('professorId', Number(v))}
        opcoes={professores}
        erro={erros.professorId}
        required
      />
      <Select
        id="turma-instrumento"
        label="Instrumento sugerido"
        value={valores.instrumentoEstudoSugeridoId ? String(valores.instrumentoEstudoSugeridoId) : ''}
        onChange={(v) => alterar('instrumentoEstudoSugeridoId', idOpcional(v))}
        opcoes={instrumentos}
        erro={erros.instrumentoEstudoSugeridoId}
      />
      <Select
        id="turma-tipo"
        label="Tipo"
        value={valores.tipo}
        onChange={(v) => alterar('tipo', v as TipoTurma)}
        opcoes={TIPOS}
        erro={erros.tipo}
        required
      />
      <Select
        id="turma-dia"
        label="Dia da semana"
        value={String(valores.diaSemana)}
        onChange={(v) => alterar('diaSemana', Number(v))}
        opcoes={DIAS.map((dia) => ({ value: String(dia), label: rotuloDiaSemana(dia) }))}
        erro={erros.diaSemana}
        required
      />
      <Input
        id="turma-horario"
        label="Horário"
        type="time"
        value={valores.horario}
        onChange={(v) => alterar('horario', v)}
        erro={erros.horario}
        required
      />
      <Input
        id="turma-capacidade"
        label="Capacidade"
        type="number"
        value={String(valores.capacidade)}
        onChange={(v) => alterar('capacidade', Number(v))}
        erro={erros.capacidade}
        required
      />
    </>
  );
}

export function TurmasPage(): React.JSX.Element {
  const professores = useLista(carregarProfessores);
  const instrumentos = useLista(carregarInstrumentosEstudo);
  const nomeProfessor = new Map(professores.itens.map((p) => [p.id, p.nome]));

  const colunas: readonly Coluna<TurmaDTO>[] = [
    {
      chave: 'nome',
      titulo: 'Turma',
      renderizar: (turma) => <strong>{turma.nome}</strong>,
      ordenarPor: (turma) => turma.nome
    },
    {
      chave: 'professor',
      titulo: 'Professor',
      renderizar: (turma) => nomeProfessor.get(turma.professorId) ?? `ID ${turma.professorId}`
    },
    { chave: 'tipo', titulo: 'Tipo', renderizar: (turma) => (turma.tipo === 'grupo' ? 'Grupo' : 'Individual') },
    {
      chave: 'dia',
      titulo: 'Dia e horário',
      renderizar: (turma) => `${rotuloDiaSemana(turma.diaSemana)} · ${formatoHora(turma.horario)}`,
      ordenarPor: (turma) => turma.diaSemana * 10000 + Number(turma.horario.replace(':', ''))
    },
    { chave: 'capacidade', titulo: 'Vagas', renderizar: (turma) => String(turma.capacidade), alinhar: 'centro' },
    {
      chave: 'situacao',
      titulo: 'Situação',
      renderizar: (turma) => <Badge texto={turma.ativa ? 'Ativa' : 'Arquivada'} tom={turma.ativa ? 'sucesso' : 'neutro'} />
    }
  ];

  return (
    <CrudPage<TurmaDTO, CriarTurmaInput>
      titulo="Turmas"
      subtitulo="Grade semanal, professor responsável e instrumento sugerido."
      rotuloItem={(turma) => turma.nome}
      api={api.turma}
      colunas={colunas}
      chave={(turma) => turma.id}
      pesquisavel={(turma) => `${turma.nome} ${nomeProfessor.get(turma.professorId) ?? ''}`}
      valoresParaCriar={vazio}
      valoresParaEditar={paraEdicao}
      normalizar={normalizar}
      renderizarFormulario={(campos) => (
        <Formulario {...campos} professores={opcoesDe(professores.itens, (p) => p.nome)} instrumentos={opcoesDe(instrumentos.itens, (i) => i.nome)} />
      )}
      acoes={{ criar: 'gerenciarEstrutura', excluir: 'excluirEstrutura' }}
      rotuloExcluir="Arquivar"
      mensagemExcluir={(turma) =>
        `Arquivar \"${turma.nome}\"? Turmas com matrículas ativas não podem ser arquivadas; desative as matrículas antes.`
      }
      placeholderBusca="Buscar por turma ou professor…"
    />
  );
}
