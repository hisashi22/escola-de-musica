import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { CrudApi, ErroApp, Resposta } from '../../shared/tipos';
import {
  Button,
  ConfirmDialog,
  ErrorState,
  Modal,
  SectionTitle,
  Tabela,
  ToastContainer,
  Toolbar,
  type Coluna
} from '../components';
import { useForm } from '../hooks/useForm';
import { useSessao } from '../hooks/useSessao';
import { useToasts, type ToastTipo } from '../hooks/useToasts';
import { mensagemAmigavel } from '../lib/erros';
import type { AcaoUi } from '../lib/permissoesUi';
import styles from './CrudPage.module.css';

export interface CamposFormulario<Criar> {
  valores: Criar;
  alterar: <K extends keyof Criar>(campo: K, valor: Criar[K]) => void;
  erros: Partial<Record<keyof Criar, string>>;
  erroGeral?: string;
  editando: boolean;
}

export interface CrudPageProps<Leitura, Criar> {
  titulo: string;
  subtitulo?: string;
  rotuloItem: (item: Leitura) => string;
  api: CrudApi<Leitura, Criar, Partial<Criar>>;
  colunas: readonly Coluna<Leitura>[];
  chave: (item: Leitura) => number;
  pesquisavel: (item: Leitura) => string;
  valoresParaCriar: () => Criar;
  valoresParaEditar: (item: Leitura) => Criar;
  /** Remove campos opcionais vazios antes de enviar ao backend. */
  normalizar?: (valores: Criar) => Criar;
  renderizarFormulario: (campos: CamposFormulario<Criar>) => ReactNode;
  acoes: {
    criar?: AcaoUi;
    excluir?: AcaoUi;
  };
  /** Ações específicas da entidade (ex.: trocar status de aula), antes de Editar/Arquivar. */
  acoesAdicionais?: (
    item: Leitura,
    recarregar: () => Promise<void>,
    notificar: (tipo: ToastTipo, mensagem: string) => void
  ) => ReactNode;
  rotuloExcluir?: string;
  mensagemExcluir?: (item: Leitura) => string;
  placeholderBusca?: string;
}

export function CrudPage<Leitura, Criar extends object>({
  titulo,
  subtitulo,
  rotuloItem,
  api,
  colunas,
  chave,
  pesquisavel,
  valoresParaCriar,
  valoresParaEditar,
  normalizar,
  renderizarFormulario,
  acoes,
  acoesAdicionais,
  rotuloExcluir = 'Excluir',
  mensagemExcluir,
  placeholderBusca
}: CrudPageProps<Leitura, Criar>): React.JSX.Element {
  const { pode } = useSessao();
  const toasts = useToasts();
  const [itens, setItens] = useState<Leitura[]>([]);
  const [estado, setEstado] = useState<'carregando' | 'erro' | 'pronto'>('carregando');
  const [erro, setErro] = useState<ErroApp | undefined>(undefined);
  const [busca, setBusca] = useState('');
  const [modalAberto, setModalAberto] = useState(false);
  const [editando, setEditando] = useState<Leitura | undefined>(undefined);
  const [excluindo, setExcluindo] = useState<Leitura | undefined>(undefined);
  const [processandoExclusao, setProcessandoExclusao] = useState(false);

  const form = useForm<Criar>(valoresParaCriar(), async (valores) => {
    const normalizados = normalizar?.(valores) ?? valores;
    if (editando) {
      return api.atualizar({ ...normalizados, id: chave(editando) });
    }
    return api.criar(normalizados);
  });

  async function carregar(): Promise<void> {
    setEstado('carregando');
    setErro(undefined);
    const resposta: Resposta<Leitura[]> = await api.listar();
    if (resposta.ok) {
      setItens(resposta.dados);
      setEstado('pronto');
    } else {
      setErro(resposta.erro);
      setEstado('erro');
    }
  }

  useEffect(() => {
    void carregar();
    // A operação de listagem é estável por página; recarregar é explícito via "Tentar novamente".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    if (termo === '') {
      return itens;
    }
    return itens.filter((item) => pesquisavel(item).toLocaleLowerCase('pt-BR').includes(termo));
  }, [busca, itens, pesquisavel]);

  function abrirNovo(): void {
    form.definirValores(valoresParaCriar());
    setEditando(undefined);
    setModalAberto(true);
  }

  function abrirEditar(item: Leitura): void {
    form.definirValores(valoresParaEditar(item));
    setEditando(item);
    setModalAberto(true);
  }

  async function salvar(): Promise<void> {
    const sucesso = await form.enviar();
    if (!sucesso) {
      return;
    }
    setModalAberto(false);
    toasts.adicionar('sucesso', editando ? 'Alterações salvas.' : 'Registro criado com sucesso.');
    await carregar();
  }

  async function confirmarExclusao(): Promise<void> {
    if (!excluindo) {
      return;
    }
    setProcessandoExclusao(true);
    const resposta = await api.excluir(chave(excluindo));
    setProcessandoExclusao(false);
    if (!resposta.ok) {
      toasts.adicionar('erro', mensagemAmigavel(resposta.erro));
      return;
    }
    setExcluindo(undefined);
    toasts.adicionar('sucesso', `${rotuloItem(excluindo)} foi ${rotuloExcluir.toLowerCase()}.`);
    await carregar();
  }

  const podeCriar = acoes.criar ? pode(acoes.criar) : true;
  const podeExcluir = acoes.excluir ? pode(acoes.excluir) : true;

  return (
    <>
      <SectionTitle titulo={titulo} subtitulo={subtitulo} />

      <Toolbar
        busca={busca}
        onBusca={setBusca}
        placeholderBusca={placeholderBusca}
        acoes={
          podeCriar ? (
            <Button variant="primario" onClick={abrirNovo}>
              Novo
            </Button>
          ) : null
        }
      />

      <Tabela<Leitura>
        colunas={colunas}
        itens={filtrados}
        chave={chave}
        estado={estado}
        legenda={`${filtrados.length} registro(s) encontrado(s)`}
        mensagemVazia={
          busca.trim() === '' ? `Nenhum registro de ${titulo.toLowerCase()}.` : 'Nenhum resultado para a busca.'
        }
        acaoVazia={
          podeCriar && busca.trim() === '' ? (
            <Button onClick={abrirNovo}>Cadastrar o primeiro</Button>
          ) : null
        }
        mensagemErro={erro ? mensagemAmigavel(erro) : undefined}
        onTentarNovamente={() => void carregar()}
        acoes={(item) => (
          <div className={styles.acoesLinha}>
            {acoesAdicionais?.(item, carregar, toasts.adicionar)}
            <Button size="sm" onClick={() => abrirEditar(item)}>
              Editar
            </Button>
            {podeExcluir ? (
              <Button size="sm" variant="perigo" onClick={() => setExcluindo(item)}>
                {rotuloExcluir}
              </Button>
            ) : null}
          </div>
        )}
      />

      <Modal
        aberto={modalAberto}
        titulo={editando ? `Editar ${titulo.toLowerCase()}` : `Novo ${titulo.toLowerCase()}`}
        onFechar={() => setModalAberto(false)}
        tamanho="lg"
        rodape={
          <>
            <Button onClick={() => setModalAberto(false)} disabled={form.enviando}>
              Cancelar
            </Button>
            <Button variant="primario" onClick={() => void salvar()} loading={form.enviando}>
              Salvar
            </Button>
          </>
        }
      >
        {form.erroGeral ? (
          <p className={styles.erroGeral} role="alert">
            {form.erroGeral}
          </p>
        ) : null}
        <div className={styles.formulario}>
          {renderizarFormulario({
            valores: form.valores,
            alterar: form.alterar,
            erros: form.erros,
            erroGeral: form.erroGeral,
            editando: Boolean(editando)
          })}
        </div>
      </Modal>

      <ConfirmDialog
        aberto={Boolean(excluindo)}
        titulo={`Confirmar ${rotuloExcluir.toLowerCase()}`}
        mensagem={
          excluindo
            ? (mensagemExcluir?.(excluindo) ??
              `Tem certeza de que deseja ${rotuloExcluir.toLowerCase()} "${rotuloItem(excluindo)}"?`)
            : ''
        }
        rotuloConfirmar={rotuloExcluir}
        perigo
        loading={processandoExclusao}
        onConfirmar={() => void confirmarExclusao()}
        onCancelar={() => setExcluindo(undefined)}
      />

      <ToastContainer itens={toasts.itens} onFechar={toasts.fechar} />
    </>
  );
}
