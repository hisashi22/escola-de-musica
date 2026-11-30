import { useState } from 'react';
import type { CriarPagamentoInput, MetodoPagamento, PagamentoDTO } from '../../shared/tipos';
import { Button, Input, Modal, Select, type Coluna } from '../components';
import { CampoDinheiro } from '../features/CampoDinheiro';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import { useLista } from '../hooks/useLista';
import { useSessao } from '../hooks/useSessao';
import type { ToastTipo } from '../hooks/useToasts';
import { api } from '../lib/clienteApi';
import { mensagemAmigavel } from '../lib/erros';
import { formatoData, formatoMoeda, isoLocal } from '../lib/formato';
import { opcoesDe } from '../lib/opcoes';

const carregarMensalidades = (): ReturnType<typeof api.mensalidade.listar> => api.mensalidade.listar({});
const carregarAlunos = (): ReturnType<typeof api.aluno.listar> => api.aluno.listar({});

const METODOS: readonly { value: MetodoPagamento; label: string }[] = [
  { value: 'pix', label: 'Pix' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'cartao', label: 'Cartão' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'outro', label: 'Outro' }
];

const ROTULO_METODO: Record<MetodoPagamento, string> = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  cartao: 'Cartão',
  boleto: 'Boleto',
  outro: 'Outro'
};

function vazio(): CriarPagamentoInput {
  return { mensalidadeId: 0, valorPagoCents: 0, dataPagamento: isoLocal(), metodo: 'pix' };
}

function paraEdicao(pagamento: PagamentoDTO): CriarPagamentoInput {
  return {
    mensalidadeId: pagamento.mensalidadeId,
    valorPagoCents: pagamento.valorPagoCents,
    dataPagamento: pagamento.dataPagamento,
    metodo: pagamento.metodo,
    observacao: pagamento.observacao
  };
}

function normalizar(valores: CriarPagamentoInput): CriarPagamentoInput {
  const resultado = { ...valores };
  if (!resultado.observacao?.trim()) {
    delete resultado.observacao;
  }
  return resultado;
}

interface FormularioProps extends CamposFormulario<CriarPagamentoInput> {
  mensalidades: ReturnType<typeof opcoesDe>;
}

function Formulario({ valores, alterar, erros, mensalidades }: FormularioProps): React.JSX.Element {
  return (
    <>
      <Select
        id="pagamento-mensalidade"
        label="Mensalidade"
        value={valores.mensalidadeId ? String(valores.mensalidadeId) : ''}
        onChange={(v) => alterar('mensalidadeId', Number(v))}
        opcoes={mensalidades}
        erro={erros.mensalidadeId}
        required
      />
      <CampoDinheiro
        id="pagamento-valor"
        label="Valor pago"
        valorCents={valores.valorPagoCents}
        onChangeCents={(cents) => alterar('valorPagoCents', cents ?? 0)}
        erro={erros.valorPagoCents}
        required
      />
      <Input
        id="pagamento-data"
        label="Data do pagamento"
        type="date"
        value={valores.dataPagamento}
        onChange={(v) => alterar('dataPagamento', v)}
        erro={erros.dataPagamento}
        required
      />
      <Select
        id="pagamento-metodo"
        label="Método"
        value={valores.metodo}
        onChange={(v) => alterar('metodo', v as MetodoPagamento)}
        opcoes={METODOS}
        erro={erros.metodo}
        required
      />
      <Input
        id="pagamento-observacao"
        label="Observação"
        value={valores.observacao ?? ''}
        onChange={(v) => alterar('observacao', v)}
        erro={erros.observacao}
      />
    </>
  );
}

export interface AcaoEstornoProps {
  pagamento: PagamentoDTO;
  recarregar: () => Promise<void>;
  notificar: (tipo: ToastTipo, mensagem: string) => void;
}

/** Estorno dedicado: o pagamento original permanece e o backend valida o limite. */
export function AcaoEstorno({ pagamento, recarregar, notificar }: AcaoEstornoProps): React.JSX.Element | null {
  const { pode } = useSessao();
  const [aberto, setAberto] = useState(false);
  const [valorCents, setValorCents] = useState(pagamento.valorPagoCents);
  const [justificativa, setJustificativa] = useState('');
  const [metodo, setMetodo] = useState<MetodoPagamento>(pagamento.metodo);
  const [processando, setProcessando] = useState(false);

  if (!pode('estornarPagamento')) {
    return null;
  }

  async function confirmar(): Promise<void> {
    setProcessando(true);
    const resposta = await api.pagamento.estornar({
      pagamentoId: pagamento.id,
      valorCents,
      justificativa: justificativa.trim(),
      metodo
    });
    setProcessando(false);
    if (!resposta.ok) {
      notificar('erro', mensagemAmigavel(resposta.erro));
      return;
    }
    setAberto(false);
    setJustificativa('');
    notificar('sucesso', `Estorno de ${formatoMoeda(resposta.dados.valorCents)} registrado.`);
    await recarregar();
  }

  return (
    <>
      <Button size="sm" variant="fantasma" onClick={() => setAberto(true)}>
        Estornar
      </Button>
      <Modal
        aberto={aberto}
        titulo="Estornar pagamento"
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
              disabled={valorCents <= 0 || justificativa.trim().length < 3}
              onClick={() => void confirmar()}
            >
              Confirmar estorno
            </Button>
          </>
        }
      >
        <p>
          Valor pago original: {formatoMoeda(pagamento.valorPagoCents)}. O limite considera estornos anteriores e é validado pelo backend.
        </p>
        <CampoDinheiro
          id={`estorno-valor-${pagamento.id}`}
          label="Valor do estorno"
          valorCents={valorCents}
          onChangeCents={(cents) => setValorCents(cents ?? 0)}
          required
        />
        <Input
          id={`estorno-justificativa-${pagamento.id}`}
          label="Justificativa"
          value={justificativa}
          onChange={setJustificativa}
          erro={justificativa.length > 0 && justificativa.trim().length < 3 ? 'Informe ao menos 3 caracteres.' : undefined}
          ajuda="De 3 a 500 caracteres."
          required
        />
        <Select
          id={`estorno-metodo-${pagamento.id}`}
          label="Método da devolução"
          value={metodo}
          onChange={(v) => setMetodo(v as MetodoPagamento)}
          opcoes={METODOS}
        />
      </Modal>
    </>
  );
}

export function PagamentosPage(): React.JSX.Element {
  const mensalidades = useLista(carregarMensalidades);
  const alunos = useLista(carregarAlunos);
  const nomeAluno = new Map(alunos.itens.map((a) => [a.id, a.nome]));

  const colunas: readonly Coluna<PagamentoDTO>[] = [
    {
      chave: 'mensalidade',
      titulo: 'Mensalidade',
      renderizar: (p) => {
        const mensalidade = mensalidades.itens.find((m) => m.id === p.mensalidadeId);
        return mensalidade
          ? `${nomeAluno.get(mensalidade.alunoId) ?? 'Aluno'} · ${mensalidade.competencia}`
          : `Mensalidade #${p.mensalidadeId}`;
      }
    },
    {
      chave: 'valor',
      titulo: 'Valor pago',
      renderizar: (p) => formatoMoeda(p.valorPagoCents),
      alinhar: 'direita',
      ordenarPor: (p) => p.valorPagoCents
    },
    { chave: 'data', titulo: 'Data', renderizar: (p) => formatoData(p.dataPagamento), ordenarPor: (p) => p.dataPagamento },
    { chave: 'metodo', titulo: 'Método', renderizar: (p) => ROTULO_METODO[p.metodo] }
  ];

  return (
    <CrudPage<PagamentoDTO, CriarPagamentoInput>
      titulo="Pagamentos"
      subtitulo="Baixas de mensalidade. O saldo é recalculado pelo backend; estornos são registrados sem apagar o pagamento."
      rotuloItem={(p) => `pagamento de ${formatoMoeda(p.valorPagoCents)}`}
      api={api.pagamento}
      colunas={colunas}
      chave={(p) => p.id}
      pesquisavel={(p) => `${ROTULO_METODO[p.metodo]} ${p.observacao ?? ''} ${formatoData(p.dataPagamento)}`}
      valoresParaCriar={vazio}
      valoresParaEditar={paraEdicao}
      normalizar={normalizar}
      renderizarFormulario={(campos) => (
        <Formulario
          {...campos}
          mensalidades={opcoesDe(
            mensalidades.itens,
            (m) => `${nomeAluno.get(m.alunoId) ?? 'Aluno'} · ${m.competencia}`
          )}
        />
      )}
      acoes={{ criar: 'gerenciarFinanceiro', excluir: 'excluirPagamento' }}
      acoesAdicionais={(pagamento, recarregar, notificar) => (
        <AcaoEstorno pagamento={pagamento} recarregar={recarregar} notificar={notificar} />
      )}
      rotuloExcluir="Excluir"
      mensagemExcluir={(p) =>
        `Excluir o pagamento de ${formatoMoeda(p.valorPagoCents)} de ${formatoData(p.dataPagamento)}? O saldo da mensalidade será recalculado.`
      }
      placeholderBusca="Buscar por método, data ou observação…"
    />
  );
}
