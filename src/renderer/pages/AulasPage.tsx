import { useState } from 'react';
import type { AulaDTO, CriarAulaInput, StatusAula } from '../../shared/tipos';
import { Badge, Button, ConfirmDialog, Input, Select, type Coluna } from '../components';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import { useLista } from '../hooks/useLista';
import { useSessao } from '../hooks/useSessao';
import type { ToastTipo } from '../hooks/useToasts';
import { tomStatusAula } from '../lib/badges';
import { api } from '../lib/clienteApi';
import { mensagemAmigavel } from '../lib/erros';
import { formatoData, formatoHora, isoLocal } from '../lib/formato';
import { opcoesDe } from '../lib/opcoes';

const carregarTurmas = (): ReturnType<typeof api.turma.listar> => api.turma.listar({});

const STATUS: readonly { value: StatusAula; label: string }[] = [
  { value: 'agendada', label: 'Agendada' },
  { value: 'realizada', label: 'Realizada' },
  { value: 'reposicao', label: 'Reposição' },
  { value: 'cancelada', label: 'Cancelada' }
];

const ROTULO_STATUS: Record<StatusAula, string> = {
  agendada: 'Agendada',
  realizada: 'Realizada',
  reposicao: 'Reposição',
  cancelada: 'Cancelada'
};

function vazio(): CriarAulaInput {
  return { turmaId: 0, data: isoLocal(), horario: '19:00', status: 'agendada' };
}

function paraEdicao(aula: AulaDTO): CriarAulaInput {
  return { turmaId: aula.turmaId, data: aula.data, horario: aula.horario, status: aula.status };
}

interface FormularioProps extends CamposFormulario<CriarAulaInput> {
  turmas: ReturnType<typeof opcoesDe>;
}

function Formulario({ valores, alterar, erros, turmas }: FormularioProps): React.JSX.Element {
  return (
    <>
      <Select
        id="aula-turma"
        label="Turma"
        value={valores.turmaId ? String(valores.turmaId) : ''}
        onChange={(v) => alterar('turmaId', Number(v))}
        opcoes={turmas}
        erro={erros.turmaId}
        required
      />
      <Input id="aula-data" label="Data" type="date" value={valores.data} onChange={(v) => alterar('data', v)} erro={erros.data} required />
      <Input id="aula-horario" label="Horário" type="time" value={valores.horario} onChange={(v) => alterar('horario', v)} erro={erros.horario} required />
      <Select
        id="aula-status"
        label="Status"
        value={valores.status}
        onChange={(v) => alterar('status', v as StatusAula)}
        opcoes={STATUS}
        erro={erros.status}
        ajuda="O status oficial é gravado pelo backend; esta lista apenas envia o valor escolhido."
      />
    </>
  );
}

export interface AcoesRapidasProps {
  aula: AulaDTO;
  recarregar: () => Promise<void>;
  notificar: (tipo: ToastTipo, mensagem: string) => void;
}

/** Atalhos de status que usam somente `aula.alterarStatus`, sem regra de negócio no renderer. */
export function AcoesRapidas({ aula, recarregar, notificar }: AcoesRapidasProps): React.JSX.Element | null {
  const { pode } = useSessao();
  const [alterando, setAlterando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  if (!pode('gerenciarAulas')) {
    return null;
  }

  async function mudar(status: StatusAula): Promise<void> {
    setAlterando(true);
    const resposta = await api.aula.alterarStatus({ id: aula.id, status });
    setAlterando(false);
    if (!resposta.ok) {
      notificar('erro', mensagemAmigavel(resposta.erro));
      return;
    }
    notificar('sucesso', `Aula marcada como ${ROTULO_STATUS[status].toLowerCase()}.`);
    await recarregar();
  }

  return (
    <>
      {aula.status === 'agendada' || aula.status === 'reposicao' ? (
        <Button size="sm" onClick={() => void mudar('realizada')} disabled={alterando}>
          Marcar realizada
        </Button>
      ) : null}
      {aula.status !== 'cancelada' ? (
        <Button size="sm" variant="fantasma" onClick={() => setConfirmando(true)} disabled={alterando}>
          Cancelar aula
        </Button>
      ) : null}
      <ConfirmDialog
        aberto={confirmando}
        titulo="Cancelar aula"
        mensagem={`Cancelar a aula de ${formatoData(aula.data)} às ${formatoHora(aula.horario)}? O registro será mantido com status cancelado.`}
        rotuloConfirmar="Cancelar aula"
        perigo
        loading={alterando}
        onConfirmar={() => {
          setConfirmando(false);
          void mudar('cancelada');
        }}
        onCancelar={() => setConfirmando(false)}
      />
    </>
  );
}

export function AulasPage(): React.JSX.Element {
  const turmas = useLista(carregarTurmas);
  const nomeTurma = new Map(turmas.itens.map((t) => [t.id, t.nome]));

  const colunas: readonly Coluna<AulaDTO>[] = [
    {
      chave: 'data',
      titulo: 'Data e horário',
      renderizar: (aula) => (
        <strong>
          {formatoData(aula.data)} · {formatoHora(aula.horario)}
        </strong>
      ),
      ordenarPor: (aula) => `${aula.data}${aula.horario}`
    },
    {
      chave: 'turma',
      titulo: 'Turma',
      renderizar: (aula) => nomeTurma.get(aula.turmaId) ?? `ID ${aula.turmaId}`
    },
    {
      chave: 'status',
      titulo: 'Status',
      renderizar: (aula) => <Badge texto={ROTULO_STATUS[aula.status]} tom={tomStatusAula(aula.status)} />
    }
  ];

  return (
    <CrudPage<AulaDTO, CriarAulaInput>
      titulo="Aulas"
      subtitulo="Agenda do caderno. Nomes de turma/professor vêm das listas já expostas no contrato."
      rotuloItem={(aula) => `aula de ${formatoData(aula.data)}`}
      api={api.aula}
      colunas={colunas}
      chave={(aula) => aula.id}
      pesquisavel={(aula) => `${formatoData(aula.data)} ${nomeTurma.get(aula.turmaId) ?? ''} ${aula.status}`}
      valoresParaCriar={vazio}
      valoresParaEditar={paraEdicao}
      renderizarFormulario={(campos) => <Formulario {...campos} turmas={opcoesDe(turmas.itens, (t) => t.nome)} />}
      acoes={{ criar: 'gerenciarAulas', excluir: 'excluirEstrutura' }}
      acoesAdicionais={(aula, recarregar, notificar) => (
        <AcoesRapidas aula={aula} recarregar={recarregar} notificar={notificar} />
      )}
      rotuloExcluir="Excluir"
      mensagemExcluir={(aula) =>
        `Excluir permanentemente a aula de ${formatoData(aula.data)} às ${formatoHora(aula.horario)}? Prefira cancelar para manter o histórico.`
      }
      placeholderBusca="Buscar por data, turma ou status…"
    />
  );
}
