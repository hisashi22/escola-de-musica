import type {
  CriarInstrumentoInput,
  EstadoInstrumento,
  InstrumentoDTO,
  TipoInstrumentoFisico
} from '../../shared/tipos';
import { Badge, Checkbox, Input, Select, type Coluna } from '../components';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import { api } from '../lib/clienteApi';
import { tomEstadoInstrumento } from '../lib/badges';

const CATEGORIAS: readonly { value: TipoInstrumentoFisico; label: string }[] = [
  { value: 'cordas', label: 'Cordas' },
  { value: 'teclas', label: 'Teclas' },
  { value: 'sopro', label: 'Sopro' },
  { value: 'percussao', label: 'Percussão' },
  { value: 'outro', label: 'Outro' }
];

const ESTADOS: readonly { value: EstadoInstrumento; label: string }[] = [
  { value: 'otimo', label: 'Ótimo' },
  { value: 'bom', label: 'Bom' },
  { value: 'regular', label: 'Regular' },
  { value: 'danificado', label: 'Danificado' }
];

const ROTULO_CATEGORIA: Record<TipoInstrumentoFisico, string> = {
  cordas: 'Cordas',
  teclas: 'Teclas',
  sopro: 'Sopro',
  percussao: 'Percussão',
  outro: 'Outro'
};

const ROTULO_ESTADO: Record<EstadoInstrumento, string> = {
  otimo: 'Ótimo',
  bom: 'Bom',
  regular: 'Regular',
  danificado: 'Danificado'
};

function vazio(): CriarInstrumentoInput {
  return { nome: '', categoria: 'cordas', estado: 'bom', disponivel: true };
}

function paraEdicao(instrumento: InstrumentoDTO): CriarInstrumentoInput {
  return {
    nome: instrumento.nome,
    categoria: instrumento.categoria,
    numeroSerie: instrumento.numeroSerie,
    estado: instrumento.estado,
    disponivel: instrumento.disponivel
  };
}

function normalizar(valores: CriarInstrumentoInput): CriarInstrumentoInput {
  const resultado: CriarInstrumentoInput = { ...valores };
  if (!resultado.numeroSerie?.trim()) {
    delete resultado.numeroSerie;
  }
  return resultado;
}

const colunas: readonly Coluna<InstrumentoDTO>[] = [
  {
    chave: 'nome',
    titulo: 'Instrumento',
    renderizar: (i) => <strong>{i.nome}</strong>,
    ordenarPor: (i) => i.nome
  },
  { chave: 'categoria', titulo: 'Categoria', renderizar: (i) => ROTULO_CATEGORIA[i.categoria] },
  {
    chave: 'estado',
    titulo: 'Estado',
    renderizar: (i) => <Badge texto={ROTULO_ESTADO[i.estado]} tom={tomEstadoInstrumento(i.estado)} />
  },
  {
    chave: 'disponivel',
    titulo: 'Disponibilidade',
    renderizar: (i) => (
      <Badge texto={i.disponivel ? 'Disponível' : 'Emprestado'} tom={i.disponivel ? 'sucesso' : 'aviso'} />
    )
  },
  {
    chave: 'situacao',
    titulo: 'Situação',
    renderizar: (i) => <Badge texto={i.ativo ? 'Ativo' : 'Arquivado'} tom={i.ativo ? 'sucesso' : 'neutro'} />
  }
];

function Formulario({ valores, alterar, erros }: CamposFormulario<CriarInstrumentoInput>): React.JSX.Element {
  return (
    <>
      <Input id="inst-nome" label="Nome" value={valores.nome} onChange={(v) => alterar('nome', v)} erro={erros.nome} required />
      <Select
        id="inst-categoria"
        label="Categoria"
        value={valores.categoria}
        onChange={(v) => alterar('categoria', v as TipoInstrumentoFisico)}
        opcoes={CATEGORIAS}
        erro={erros.categoria}
        required
      />
      <Input id="inst-serie" label="Número de série" value={valores.numeroSerie ?? ''} onChange={(v) => alterar('numeroSerie', v)} erro={erros.numeroSerie} />
      <Select
        id="inst-estado"
        label="Estado"
        value={valores.estado}
        onChange={(v) => alterar('estado', v as EstadoInstrumento)}
        opcoes={ESTADOS}
        erro={erros.estado}
        required
      />
      <Checkbox
        id="inst-disponivel"
        label="Disponível para empréstimo"
        checked={valores.disponivel}
        onChange={(v) => alterar('disponivel', v)}
      />
    </>
  );
}

export function InstrumentosPage(): React.JSX.Element {
  return (
    <CrudPage<InstrumentoDTO, CriarInstrumentoInput>
      titulo="Instrumentos físicos"
      subtitulo="Patrimônio da escola, estado de conservação e disponibilidade."
      rotuloItem={(i) => i.nome}
      api={api.instrumento}
      colunas={colunas}
      chave={(i) => i.id}
      pesquisavel={(i) => `${i.nome} ${i.numeroSerie ?? ''}`}
      valoresParaCriar={vazio}
      valoresParaEditar={paraEdicao}
      normalizar={normalizar}
      renderizarFormulario={(campos) => <Formulario {...campos} />}
      acoes={{ criar: 'gerenciarEstrutura', excluir: 'excluirEstrutura' }}
      rotuloExcluir="Arquivar"
      placeholderBusca="Buscar por nome ou número de série…"
    />
  );
}
