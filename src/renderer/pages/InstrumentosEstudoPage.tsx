import type { CriarInstrumentoEstudoInput, InstrumentoEstudoDTO } from '../../shared/tipos';
import { Input, Textarea, type Coluna } from '../components';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import { api } from '../lib/clienteApi';
import { formatoData } from '../lib/formato';

function vazio(): CriarInstrumentoEstudoInput {
  return { nome: '', descricao: '' };
}

function paraEdicao(item: InstrumentoEstudoDTO): CriarInstrumentoEstudoInput {
  return { nome: item.nome, descricao: item.descricao };
}

function normalizar(valores: CriarInstrumentoEstudoInput): CriarInstrumentoEstudoInput {
  const resultado: CriarInstrumentoEstudoInput = { ...valores };
  if (!resultado.descricao?.trim()) {
    delete resultado.descricao;
  }
  return resultado;
}

const colunas: readonly Coluna<InstrumentoEstudoDTO>[] = [
  {
    chave: 'nome',
    titulo: 'Instrumento',
    renderizar: (item) => <strong>{item.nome}</strong>,
    ordenarPor: (item) => item.nome
  },
  {
    chave: 'descricao',
    titulo: 'Descrição',
    renderizar: (item) => item.descricao ?? '—'
  },
  {
    chave: 'criadoEm',
    titulo: 'Cadastrado em',
    renderizar: (item) => formatoData(item.criadoEm),
    ordenarPor: (item) => item.criadoEm
  }
];

function Formulario({ valores, alterar, erros }: CamposFormulario<CriarInstrumentoEstudoInput>): React.JSX.Element {
  return (
    <>
      <Input
        id="estudo-nome"
        label="Nome"
        value={valores.nome}
        onChange={(valor) => alterar('nome', valor)}
        erro={erros.nome}
        required
        ajuda="Ex.: piano, violão, canto. Usado como sugestão nas turmas."
      />
      <Textarea
        id="estudo-descricao"
        label="Descrição"
        value={valores.descricao ?? ''}
        onChange={(valor) => alterar('descricao', valor)}
        erro={erros.descricao}
      />
    </>
  );
}

export function InstrumentosEstudoPage(): React.JSX.Element {
  return (
    <CrudPage<InstrumentoEstudoDTO, CriarInstrumentoEstudoInput>
      titulo="Instrumentos de estudo"
      subtitulo="Catálogo de instrumentos sugeridos para as turmas — sem vínculo com o patrimônio físico."
      rotuloItem={(item) => item.nome}
      api={api.instrumentoEstudo}
      colunas={colunas}
      chave={(item) => item.id}
      pesquisavel={(item) => `${item.nome} ${item.descricao ?? ''}`}
      valoresParaCriar={vazio}
      valoresParaEditar={paraEdicao}
      normalizar={normalizar}
      renderizarFormulario={(campos) => <Formulario {...campos} />}
      acoes={{ criar: 'gerenciarEstrutura', excluir: 'excluirEstrutura' }}
      rotuloExcluir="Excluir"
      mensagemExcluir={(item) =>
        `Excluir \"${item.nome}\" permanentemente? Este catálogo não possui arquivamento; vínculos existentes podem ser afetados.`
      }
      placeholderBusca="Buscar por nome ou descrição…"
    />
  );
}
