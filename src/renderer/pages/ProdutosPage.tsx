import { useState } from 'react';
import type { CriarProdutoInput, CotacaoDTO, ProdutoDTO } from '../../shared/tipos';
import { Badge, Button, Card, ErrorState, Input, Modal, Skeleton, type Coluna } from '../components';
import { CampoDinheiro } from '../features/CampoDinheiro';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import type { ToastTipo } from '../hooks/useToasts';
import { api } from '../lib/clienteApi';
import { mensagemAmigavel } from '../lib/erros';
import { formatoCotacao, formatoData, formatoMoeda } from '../lib/formato';

function vazio(): CriarProdutoInput {
  return { nome: '', margemBps: 0, estoque: 0 };
}

function paraEdicao(produto: ProdutoDTO): CriarProdutoInput {
  return {
    nome: produto.nome,
    precoUsdCents: produto.precoUsdCents,
    margemBps: produto.margemBps,
    estoque: produto.estoque
  };
}

function normalizar(valores: CriarProdutoInput): CriarProdutoInput {
  const resultado = { ...valores };
  if (resultado.precoUsdCents === undefined) {
    delete resultado.precoUsdCents;
  }
  return resultado;
}

function Formulario({ valores, alterar, erros }: CamposFormulario<CriarProdutoInput>): React.JSX.Element {
  return (
    <>
      <Input id="produto-nome" label="Nome" value={valores.nome} onChange={(v) => alterar('nome', v)} erro={erros.nome} required />
      <CampoDinheiro
        id="produto-preco-usd"
        label="Preço em USD"
        valorCents={valores.precoUsdCents}
        onChangeCents={(cents) => alterar('precoUsdCents', cents)}
        erro={erros.precoUsdCents}
        ajuda="Valor em dólar. A conversão para reais é feita pelo serviço."
      />
      <Input
        id="produto-margem"
        label="Margem (bps)"
        type="number"
        value={String(valores.margemBps)}
        onChange={(v) => alterar('margemBps', Number(v))}
        erro={erros.margemBps}
        ajuda="1 bps = 0,01%. Ex.: 1500 equivale a 15%."
      />
      <Input
        id="produto-estoque"
        label="Estoque"
        type="number"
        value={String(valores.estoque)}
        onChange={(v) => alterar('estoque', Number(v))}
        erro={erros.estoque}
      />
    </>
  );
}

export function CotacaoBar(): React.JSX.Element {
  const [estado, setEstado] = useState<'idle' | 'carregando' | 'pronto' | 'erro'>('idle');
  const [cotacao, setCotacao] = useState<CotacaoDTO | undefined>(undefined);
  const [erro, setErro] = useState<string | undefined>(undefined);

  async function consultar(): Promise<void> {
    setEstado('carregando');
    setErro(undefined);
    const resposta = await api.cotacao.consultar({ moedaOrigem: 'USD', moedaDestino: 'BRL' });
    if (!resposta.ok) {
      setErro(mensagemAmigavel(resposta.erro));
      setEstado('erro');
      return;
    }
    setCotacao(resposta.dados);
    setEstado('pronto');
  }

  return (
    <Card
      titulo="Cotação USD → BRL"
      acao={<Button onClick={() => void consultar()} loading={estado === 'carregando'}>Consultar cotação</Button>}
    >
      {estado === 'idle' ? (
        <p>Consulte a cotação antes de aplicar ou recalcular preços.</p>
      ) : estado === 'carregando' ? (
        <Skeleton linhas={2} />
      ) : estado === 'erro' ? (
        <ErrorState mensagem={erro ?? 'Não foi possível consultar a cotação.'} onTentarNovamente={() => void consultar()} />
      ) : cotacao ? (
        <div>
          <p>
            <strong>{formatoCotacao(cotacao.taxaMicros)}</strong> BRL por USD · {formatoData(cotacao.data)}
          </p>
          <Badge
            texto={cotacao.fonte === 'manual' ? 'Conferência manual' : 'Cotação automática'}
            tom={cotacao.fonte === 'manual' ? 'aviso' : 'info'}
            title={
              cotacao.fonte === 'manual'
                ? 'Valor conferido manualmente. Quem calcula e grava é o serviço.'
                : 'Valor obtido da fonte automática.'
            }
          />
        </div>
      ) : null}
    </Card>
  );
}

export interface AcoesProdutoProps {
  produto: ProdutoDTO;
  recarregar: () => Promise<void>;
  notificar: (tipo: ToastTipo, mensagem: string) => void;
}

export function AcoesProduto({ produto, recarregar, notificar }: AcoesProdutoProps): React.JSX.Element {
  const [modalAberto, setModalAberto] = useState(false);
  const [justificativa, setJustificativa] = useState('');
  const [processando, setProcessando] = useState(false);

  async function aplicar(): Promise<void> {
    setProcessando(true);
    const resposta = await api.produto.aplicarCotacao({ id: produto.id });
    setProcessando(false);
    if (!resposta.ok) {
      notificar('erro', mensagemAmigavel(resposta.erro));
      return;
    }
    notificar('sucesso', 'Cotação aplicada ao produto.');
    await recarregar();
  }

  async function recalcular(): Promise<void> {
    setProcessando(true);
    const resposta = await api.produto.recalcularPreco({
      id: produto.id,
      justificativa: justificativa.trim() === '' ? undefined : justificativa.trim()
    });
    setProcessando(false);
    if (!resposta.ok) {
      notificar('erro', mensagemAmigavel(resposta.erro));
      return;
    }
    setModalAberto(false);
    setJustificativa('');
    notificar('sucesso', 'Preço recalculado.');
    await recarregar();
  }

  return (
    <>
      <Button size="sm" onClick={() => void aplicar()} disabled={processando}>
        Aplicar cotação
      </Button>
      <Button size="sm" variant="fantasma" onClick={() => setModalAberto(true)} disabled={processando}>
        Recalcular
      </Button>
      <Modal
        aberto={modalAberto}
        titulo="Recalcular preço"
        onFechar={() => setModalAberto(false)}
        tamanho="sm"
        rodape={
          <>
            <Button onClick={() => setModalAberto(false)} disabled={processando}>Cancelar</Button>
            <Button variant="primario" onClick={() => void recalcular()} loading={processando}>Recalcular</Button>
          </>
        }
      >
        <Input
          id={`justificativa-${produto.id}`}
          label="Justificativa do ajuste"
          value={justificativa}
          onChange={setJustificativa}
          ajuda="Opcional. O cálculo e a gravação do preço são feitos pelo serviço."
        />
      </Modal>
    </>
  );
}

const colunas: readonly Coluna<ProdutoDTO>[] = [
  {
    chave: 'nome',
    titulo: 'Produto',
    renderizar: (p) => <strong>{p.nome}</strong>,
    ordenarPor: (p) => p.nome
  },
  {
    chave: 'precoUsd',
    titulo: 'Preço USD',
    renderizar: (p) => (p.precoUsdCents === undefined ? '—' : formatoMoeda(p.precoUsdCents)),
    alinhar: 'direita'
  },
  {
    chave: 'cotacao',
    titulo: 'Cotação',
    renderizar: (p) =>
      p.cotacaoUsdBrlMicros === undefined ? '—' : formatoCotacao(p.cotacaoUsdBrlMicros),
    alinhar: 'direita'
  },
  {
    chave: 'precoBrl',
    titulo: 'Preço BRL',
    renderizar: (p) => (p.precoBrlCents === undefined ? '—' : formatoMoeda(p.precoBrlCents)),
    alinhar: 'direita'
  },
  {
    chave: 'margem',
    titulo: 'Margem',
    renderizar: (p) => `${(p.margemBps / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`,
    alinhar: 'direita'
  },
  { chave: 'estoque', titulo: 'Estoque', renderizar: (p) => String(p.estoque), alinhar: 'centro' },
  {
    chave: 'situacao',
    titulo: 'Situação',
    renderizar: (p) => <Badge texto={p.ativo ? 'Ativo' : 'Arquivado'} tom={p.ativo ? 'sucesso' : 'neutro'} />
  }
];

export function ProdutosPage(): React.JSX.Element {
  return (
    <>
      <CotacaoBar />
      <CrudPage<ProdutoDTO, CriarProdutoInput>
        titulo="Produtos e cotação"
        subtitulo="Preço em dólar, margem e conversão conferida. Nenhum cálculo é feito na interface."
        rotuloItem={(p) => p.nome}
        api={api.produto}
        colunas={colunas}
        chave={(p) => p.id}
        pesquisavel={(p) => p.nome}
        valoresParaCriar={vazio}
        valoresParaEditar={paraEdicao}
        normalizar={normalizar}
        renderizarFormulario={(campos) => <Formulario {...campos} />}
        acoes={{ criar: 'gerenciarFinanceiro', excluir: 'excluirPagamento' }}
        acoesAdicionais={(produto, recarregar, notificar) => (
          <AcoesProduto produto={produto} recarregar={recarregar} notificar={notificar} />
        )}
        rotuloExcluir="Arquivar"
        placeholderBusca="Buscar produto…"
      />
    </>
  );
}
