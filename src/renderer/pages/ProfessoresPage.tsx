import type { CriarProfessorInput, ProfessorDTO } from '../../shared/tipos';
import { Badge, Input, type Coluna } from '../components';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import { api } from '../lib/clienteApi';
import { mascararEmail, mascaraTelefone } from '../lib/formato';

function vazio(): CriarProfessorInput {
  return { nome: '', especialidade: '' };
}

function paraEdicao(professor: ProfessorDTO): CriarProfessorInput {
  return {
    nome: professor.nome,
    email: professor.email,
    telefone: professor.telefone,
    especialidade: professor.especialidade
  };
}

function normalizar(valores: CriarProfessorInput): CriarProfessorInput {
  const resultado: CriarProfessorInput = { ...valores };
  if (!resultado.email?.trim()) {
    delete resultado.email;
  }
  if (!resultado.telefone?.trim()) {
    delete resultado.telefone;
  }
  return resultado;
}

const colunas: readonly Coluna<ProfessorDTO>[] = [
  {
    chave: 'nome',
    titulo: 'Nome',
    renderizar: (professor) => <strong>{professor.nome}</strong>,
    ordenarPor: (professor) => professor.nome
  },
  { chave: 'especialidade', titulo: 'Especialidade', renderizar: (p) => p.especialidade },
  {
    chave: 'contato',
    titulo: 'Contato',
    renderizar: (professor) =>
      professor.email ? mascararEmail(professor.email) : professor.telefone ? mascaraTelefone(professor.telefone) : '—'
  },
  {
    chave: 'situacao',
    titulo: 'Situação',
    renderizar: (professor) => (
      <Badge texto={professor.ativo ? 'Ativo' : 'Arquivado'} tom={professor.ativo ? 'sucesso' : 'neutro'} />
    )
  }
];

function Formulario({ valores, alterar, erros }: CamposFormulario<CriarProfessorInput>): React.JSX.Element {
  return (
    <>
      <Input id="prof-nome" label="Nome" value={valores.nome} onChange={(v) => alterar('nome', v)} erro={erros.nome} required />
      <Input id="prof-especialidade" label="Especialidade" value={valores.especialidade} onChange={(v) => alterar('especialidade', v)} erro={erros.especialidade} required ajuda="Ex.: piano, violão, canto." />
      <Input id="prof-email" label="E-mail" type="email" value={valores.email ?? ''} onChange={(v) => alterar('email', v)} erro={erros.email} />
      <Input id="prof-telefone" label="Telefone" value={valores.telefone ?? ''} onChange={(v) => alterar('telefone', mascaraTelefone(v))} erro={erros.telefone} inputMode="tel" />
    </>
  );
}

export function ProfessoresPage(): React.JSX.Element {
  return (
    <CrudPage<ProfessorDTO, CriarProfessorInput>
      titulo="Professores"
      subtitulo="Especialidade e contato. As turmas vinculadas aparecem no cadastro de turmas."
      rotuloItem={(professor) => professor.nome}
      api={api.professor}
      colunas={colunas}
      chave={(professor) => professor.id}
      pesquisavel={(professor) => `${professor.nome} ${professor.especialidade}`}
      valoresParaCriar={vazio}
      valoresParaEditar={paraEdicao}
      normalizar={normalizar}
      renderizarFormulario={(campos) => <Formulario {...campos} />}
      acoes={{ criar: 'gerenciarEstrutura', excluir: 'excluirEstrutura' }}
      rotuloExcluir="Arquivar"
      placeholderBusca="Buscar por nome ou especialidade…"
    />
  );
}
