import type { AlunoDTO, CriarAlunoInput } from '../../shared/tipos';
import { Badge, Checkbox, Input, type Coluna } from '../components';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import { EnderecoFields, type CamposEndereco } from '../features/EnderecoFields';
import { api } from '../lib/clienteApi';
import { formatoData, mascararEmail, mascaraTelefone } from '../lib/formato';

function vazio(): CriarAlunoInput {
  return {
    nome: '',
    cep: '',
    logradouro: '',
    numero: '',
    bairro: '',
    cidade: '',
    uf: '',
    optInLembrete: false
  };
}

function paraEdicao(aluno: AlunoDTO): CriarAlunoInput {
  return {
    nome: aluno.nome,
    email: aluno.email,
    telefone: aluno.telefone,
    cep: aluno.cep,
    logradouro: aluno.logradouro,
    numero: aluno.numero,
    complemento: aluno.complemento,
    bairro: aluno.bairro,
    cidade: aluno.cidade,
    uf: aluno.uf,
    optInLembrete: aluno.optInLembrete,
    telegramChatId: aluno.telegramChatId
  };
}

type CampoOpcional = 'email' | 'telefone' | 'complemento' | 'telegramChatId';

function normalizar(valores: CriarAlunoInput): CriarAlunoInput {
  const resultado: CriarAlunoInput = { ...valores };
  const opcionais: readonly CampoOpcional[] = [
    'email',
    'telefone',
    'complemento',
    'telegramChatId'
  ];
  for (const campo of opcionais) {
    const atual = resultado[campo];
    if (typeof atual === 'string' && atual.trim() === '') {
      delete resultado[campo];
    }
  }
  return resultado;
}

const colunas: readonly Coluna<AlunoDTO>[] = [
  {
    chave: 'nome',
    titulo: 'Nome',
    renderizar: (aluno) => <strong>{aluno.nome}</strong>,
    ordenarPor: (aluno) => aluno.nome
  },
  {
    chave: 'contato',
    titulo: 'Contato',
    renderizar: (aluno) =>
      aluno.email ? mascararEmail(aluno.email) : aluno.telefone ? mascaraTelefone(aluno.telefone) : '—'
  },
  {
    chave: 'cidade',
    titulo: 'Cidade/UF',
    renderizar: (aluno) => `${aluno.cidade}/${aluno.uf}`
  },
  {
    chave: 'matricula',
    titulo: 'Desde',
    renderizar: (aluno) => formatoData(aluno.criadoEm)
  },
  {
    chave: 'situacao',
    titulo: 'Situação',
    renderizar: (aluno) => (
      <Badge
        texto={aluno.ativo ? 'Ativo' : 'Arquivado'}
        tom={aluno.ativo ? 'sucesso' : 'neutro'}
      />
    )
  }
];

function Formulario({ valores, alterar, erros }: CamposFormulario<CriarAlunoInput>): React.JSX.Element {
  const alterarEndereco = (campo: keyof CamposEndereco, valor: string): void => {
    alterar(campo as keyof CamposEndereco & keyof CriarAlunoInput, valor);
  };

  return (
    <>
      <Input
        id="aluno-nome"
        label="Nome"
        value={valores.nome}
        onChange={(valor) => alterar('nome', valor)}
        erro={erros.nome}
        required
      />
      <Input
        id="aluno-email"
        label="E-mail"
        type="email"
        value={valores.email ?? ''}
        onChange={(valor) => alterar('email', valor)}
        erro={erros.email}
      />
      <Input
        id="aluno-telefone"
        label="Telefone"
        value={valores.telefone ?? ''}
        onChange={(valor) => alterar('telefone', mascaraTelefone(valor))}
        erro={erros.telefone}
        inputMode="tel"
      />
      <EnderecoFields
        valores={valores}
        aoAlterar={alterarEndereco}
        erros={erros}
      />
      <Checkbox
        id="aluno-optin"
        label="Deseja receber lembretes de aula por mensagem"
        checked={valores.optInLembrete}
        onChange={(valor) => alterar('optInLembrete', valor)}
        descricao="O aluno precisa ter iniciado a conversa com o bot. Você pode revogar o consentimento a qualquer momento."
      />
      {valores.optInLembrete ? (
        <Input
          id="aluno-chat"
          label="ID de conversa"
          value={valores.telegramChatId ?? ''}
          onChange={(valor) => alterar('telegramChatId', valor)}
          erro={erros.telegramChatId}
          ajuda="Dado pessoal: exibido por completo somente neste formulário."
        />
      ) : null}
    </>
  );
}

export function AlunosPage(): React.JSX.Element {
  return (
    <CrudPage<AlunoDTO, CriarAlunoInput>
      titulo="Alunos"
      subtitulo="Cadastro, contato, endereço e consentimento para lembretes."
      rotuloItem={(aluno) => aluno.nome}
      api={api.aluno}
      colunas={colunas}
      chave={(aluno) => aluno.id}
      pesquisavel={(aluno) => `${aluno.nome} ${aluno.email ?? ''} ${aluno.cidade}`}
      valoresParaCriar={vazio}
      valoresParaEditar={paraEdicao}
      normalizar={normalizar}
      renderizarFormulario={(campos) => <Formulario {...campos} />}
      acoes={{ criar: 'gerenciarAlunos', excluir: 'excluirAluno' }}
      rotuloExcluir="Arquivar"
      mensagemExcluir={(aluno) =>
        `Arquivar "${aluno.nome}"? O histórico será preservado e o aluno ficará oculto nas listas.`
      }
      placeholderBusca="Buscar por nome, e-mail ou cidade…"
    />
  );
}
