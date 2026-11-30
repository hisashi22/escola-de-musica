import { useState } from 'react';
import type {
  CriarMensalidadeInput,
  MensalidadeDTO,
  SaldoMensalidadeDTO,
  StatusMensalidade
} from '../../shared/tipos';
import { Badge, Button, Card, Input, Modal, Select, Skeleton, type Coluna } from '../components';
import { CampoDinheiro } from '../features/CampoDinheiro';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import { useLista } from '../hooks/useLista';
import { useSessao } from '../hooks/useSessao';
import type { ToastTipo } from '../hooks/useToasts';
import { tomStatusMensalidade } from '../lib/badges';
import { api } from '../lib/clienteApi';
import { mensagemAmigavel } from '../lib/erros';
import { formatoData, formatoMoeda } from '../lib/formato';
import { opcoesDe } from '../lib/opcoes';

const carregarAlunos = (): ReturnType<typeof api.aluno.listar> => api.aluno.listar({});

const ROTULO_STATUS: Record<StatusMensalidade, string> = {
  aberta: 'Aberta',
  paga: 'Paga',
  atrasada: 'Atrasada',
  cancelada: 'Cancelada'
};

function competenciaAtual(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`;
}

function vazio(): CriarMensalidadeInput {
  return { alunoId: 0, competencia: competenciaAtual(), valorCents: 0, vencimento: '' };
}

function paraEdicao(mensalidade: MensalidadeDTO): CriarMensalidadeInput {
  return {
    alunoId: mensalidade.alunoId,
    competencia: mensalidade.competencia,
    valorCents: mensalidade.valorCents,
    vencimento: mensalidade.vencimento
  };
}

interface FormularioProps extends CamposFormulario<CriarMensalidadeInput> {
  alunos: ReturnType<typeof opcoesDe>;
}

function Formulario({ valores, alterar, erros, alunos }: FormularioProps): React.JSX.Element {
  return (
    <>
      <Select
        id="mensalidade-aluno"
        label="Aluno"
        value={valores.alunoId ? String(valores.alunoId) : ''}
        onChange={(v) => alterar('alunoId', Number(v))}
        opcoes={alunos}
        erro={erros.alunoId}
        required
      />
      <Input
        id="mensalidade-competencia"
        label="Competência"
        type="month"
        value={valores.competencia}
        onChange={(v) => alterar('competencia', v)}
        erro={erros.competencia}
        required
        ajuda="Formato mês/ano. O status oficial é calculado pelo backend."
      />
      <CampoDinheiro
        id="mensalidade-valor"
        label="Valor"
        valorCents={valores.valorCents}
        onChangeCents={(cents) => alterar('valorCents', cents ?? 0)}
        erro={erros.valorCents}
        required
      />
      <Input
        id="mensalidade-vencimento"
        label="Vencimento"
        type="date"
        value={valores.vencimento}
        onChange={(v) => alterar('vencimento', v)}
        erro={erros.vencimento}
        required
      />
    </>
  );
}

export interface AcaoSaldoProps {
  mensalidade: MensalidadeDTO;
  notificar: (tipo: ToastTipo, mensagem: string) => void;
}

/** Consulta `mensalidade.calcularSaldo`. O rótulo "parcial" é apenas visual, derivado do saldo. */
export function AcaoSaldo({ mensalidade, notificar }: AcaoSaldoProps): React.JSX.Element {
  const [aberto, setAberto] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [saldo, setSaldo] = useState<SaldoMensalidadeDTO | undefined>(undefined);
  const [erro, setErro] = useState<string | undefined>(undefined);

  async function abrir(): Promise<void> {
    setAberto(true);
    setCarregando(true);
    setErro(undefined);
    setSaldo(undefined);
    const resposta = await api.mensalidade.calcularSaldo({ mensalidadeId: mensalidade.id });
    setCarregando(false);
    if (!resposta.ok) {
      const mensagem = mensagemAmigavel(resposta.erro);
      setErro(mensagem);
      notificar('erro', mensagem);
      return;
    }
    setSaldo(resposta.dados);
  }

  const parcial = saldo !== undefined && saldo.pagoCents > 0 && saldo.saldoCents > 0;

  return (
    <>
      <Button size="sm" onClick={() => void abrir()}>
        Ver saldo
      </Button>
      <Modal aberto={aberto} titulo="Saldo da mensalidade" onFechar={() => setAberto(false)} tamanho="sm">
        {carregando ? (
          <Skeleton linhas={4} />
        ) : erro ? (
          <p role="alert">{erro}</p>
        ) : saldo ? (
          <Card>
            <p>
              <strong>Status oficial:</strong>{' '}
              <Badge texto={ROTULO_STATUS[saldo.status]} tom={tomStatusMensalidade(saldo.status)} />
            </p>
            <p>Valor: {formatoMoeda(saldo.valorCents)}</p>
            <p>Pago: {formatoMoeda(saldo.pagoCents)}</p>
            <p>Saldo: {formatoMoeda(saldo.saldoCents)}</p>
            <p>{saldo.atrasada ? `Atrasada há ${saldo.diasAtraso} dia(s).` : 'Dentro do prazo.'}</p>
            {parcial ? (
              <p title="Rótulo visual derivado do saldo; o status oficial vem do backend.">
                Pagamento parcial (indicador visual)
              </p>
            ) : null}
          </Card>
        ) : null}
      </Modal>
    </>
  );
}

export interface AcaoCancelarProps {
  mensalidade: MensalidadeDTO;
  recarregar: () => Promise<void>;
  notificar: (tipo: ToastTipo, mensagem: string) => void;
}

/** Usa o canal dedicado: cancelar nunca chama `excluir`. */
export function AcaoCancelar({ mensalidade, recarregar, notificar }: AcaoCancelarProps): React.JSX.Element | null {
  const { pode } = useSessao();
  const [aberto, setAberto] = useState(false);
  const [justificativa, setJustificativa] = useState('');
  const [processando, setProcessando] = useState(false);

  if (!pode('cancelarMensalidade') || mensalidade.status === 'cancelada') {
    return null;
  }

  async function confirmar(): Promise<void> {
    setProcessando(true);
    const resposta = await api.mensalidade.cancelar({
      id: mensalidade.id,
      justificativa: justificativa.trim()
    });
    setProcessando(false);
    if (!resposta.ok) {
      notificar('erro', mensagemAmigavel(resposta.erro));
      return;
    }
    setAberto(false);
    setJustificativa('');
    notificar('sucesso', 'Mensalidade cancelada.');
    await recarregar();
  }

  return (
    <>
      <Button size="sm" variant="fantasma" onClick={() => setAberto(true)}>
        Cancelar
      </Button>
      <Modal
        aberto={aberto}
        titulo="Cancelar mensalidade"
        onFechar={() => setAberto(false)}
        tamanho="sm"
        rodape={
          <>
            <Button onClick={() => setAberto(false)} disabled={processando}>
              Voltar
            </Button>
            <Button
              variant="perigo"
              loading={processando}
              disabled={justificativa.trim().length < 3}
              onClick={() => void confirmar()}
            >
              Confirmar cancelamento
            </Button>
          </>
        }
      >
        <p>
          O cancelamento é registrado com data, usuário e justificativa. Pagamentos já lançados não são apagados.
        </p>
        <Input
          id={`cancelar-justificativa-${mensalidade.id}`}
          label="Justificativa"
          value={justificativa}
          onChange={setJustificativa}
          erro={justificativa.length > 0 && justificativa.trim().length < 3 ? 'Informe ao menos 3 caracteres.' : undefined}
          ajuda="De 3 a 500 caracteres."
          required
        />
      </Modal>
    </>
  );
}

export function MensalidadesPage(): React.JSX.Element {
  const alunos = useLista(carregarAlunos);
  const nomeAluno = new Map(alunos.itens.map((a) => [a.id, a.nome]));

  const colunas: readonly Coluna<MensalidadeDTO>[] = [
    {
      chave: 'aluno',
      titulo: 'Aluno',
      renderizar: (m) => <strong>{nomeAluno.get(m.alunoId) ?? `ID ${m.alunoId}`}</strong>,
      ordenarPor: (m) => nomeAluno.get(m.alunoId) ?? ''
    },
    { chave: 'competencia', titulo: 'Competência', renderizar: (m) => m.competencia, ordenarPor: (m) => m.competencia },
    {
      chave: 'valor',
      titulo: 'Valor',
      renderizar: (m) => formatoMoeda(m.valorCents),
      alinhar: 'direita',
      ordenarPor: (m) => m.valorCents
    },
    { chave: 'vencimento', titulo: 'Vencimento', renderizar: (m) => formatoData(m.vencimento), ordenarPor: (m) => m.vencimento },
    {
      chave: 'status',
      titulo: 'Status',
      renderizar: (m) => <Badge texto={ROTULO_STATUS[m.status]} tom={tomStatusMensalidade(m.status)} />
    },
    {
      chave: 'cancelamento',
      titulo: 'Cancelamento',
      renderizar: (m) =>
        m.canceladaEm ? (
          <span title={m.canceladaPorUsuarioId ? `Usuário #${m.canceladaPorUsuarioId}` : undefined}>
            {formatoData(m.canceladaEm)} · {m.cancelamentoJustificativa ?? '—'}
          </span>
        ) : (
          '—'
        ),
      ordenarPor: (m) => m.canceladaEm ?? ''
    }
  ];

  return (
    <CrudPage<MensalidadeDTO, CriarMensalidadeInput>
      titulo="Mensalidades"
      subtitulo="Competência, valor e vencimento. Situação e cancelamento são oficiais do backend; o saldo é consultado sob demanda."
      rotuloItem={(m) => `${nomeAluno.get(m.alunoId) ?? 'aluno'} · ${m.competencia}`}
      api={api.mensalidade}
      colunas={colunas}
      chave={(m) => m.id}
      pesquisavel={(m) =>
        `${nomeAluno.get(m.alunoId) ?? ''} ${m.competencia} ${m.status} ${m.cancelamentoJustificativa ?? ''}`
      }
      valoresParaCriar={vazio}
      valoresParaEditar={paraEdicao}
      renderizarFormulario={(campos) => <Formulario {...campos} alunos={opcoesDe(alunos.itens, (a) => a.nome)} />}
      acoes={{ criar: 'gerenciarFinanceiro' }}
      acoesAdicionais={(mensalidade, recarregar, notificar) => (
        <>
          <AcaoSaldo mensalidade={mensalidade} notificar={notificar} />
          <AcaoCancelar mensalidade={mensalidade} recarregar={recarregar} notificar={notificar} />
        </>
      )}
      placeholderBusca="Buscar por aluno, competência, status ou justificativa…"
    />
  );
}
