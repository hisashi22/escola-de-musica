import { useState } from 'react';
import type { CriarEmprestimoInput, EmprestimoDTO } from '../../shared/tipos';
import { Badge, Button, Input, Select, type Coluna } from '../components';
import { CrudPage, type CamposFormulario } from '../features/CrudPage';
import { useLista } from '../hooks/useLista';
import { useSessao } from '../hooks/useSessao';
import type { ToastTipo } from '../hooks/useToasts';
import { api } from '../lib/clienteApi';
import { mensagemAmigavel } from '../lib/erros';
import { formatoData, isoLocal } from '../lib/formato';
import { opcoesDe } from '../lib/opcoes';

const carregarAlunos = (): ReturnType<typeof api.aluno.listar> => api.aluno.listar({});
const carregarInstrumentos = (): ReturnType<typeof api.instrumento.listar> => api.instrumento.listar({});
const carregarUsuarios = (): ReturnType<typeof api.usuario.listar> => api.usuario.listar({});

function vazio(): CriarEmprestimoInput {
  return { instrumentoId: 0, alunoId: 0, dataSaida: isoLocal() };
}

function paraEdicao(emprestimo: EmprestimoDTO): CriarEmprestimoInput {
  return {
    instrumentoId: emprestimo.instrumentoId,
    alunoId: emprestimo.alunoId,
    responsavelUsuarioId: emprestimo.responsavelUsuarioId,
    dataSaida: emprestimo.dataSaida,
    observacao: emprestimo.observacao
  };
}

function normalizar(valores: CriarEmprestimoInput): CriarEmprestimoInput {
  const resultado = { ...valores };
  if (resultado.responsavelUsuarioId === undefined) {
    delete resultado.responsavelUsuarioId;
  }
  if (!resultado.observacao?.trim()) {
    delete resultado.observacao;
  }
  return resultado;
}

interface FormularioProps extends CamposFormulario<CriarEmprestimoInput> {
  alunos: ReturnType<typeof opcoesDe>;
  instrumentos: ReturnType<typeof opcoesDe>;
  usuarios: ReturnType<typeof opcoesDe>;
}

function Formulario({ valores, alterar, erros, alunos, instrumentos, usuarios }: FormularioProps): React.JSX.Element {
  return (
    <>
      <Select
        id="emprestimo-instrumento"
        label="Instrumento"
        value={valores.instrumentoId ? String(valores.instrumentoId) : ''}
        onChange={(v) => alterar('instrumentoId', Number(v))}
        opcoes={instrumentos}
        erro={erros.instrumentoId}
        required
      />
      <Select
        id="emprestimo-aluno"
        label="Aluno responsável"
        value={valores.alunoId ? String(valores.alunoId) : ''}
        onChange={(v) => alterar('alunoId', Number(v))}
        opcoes={alunos}
        erro={erros.alunoId}
        required
      />
      <Select
        id="emprestimo-usuario"
        label="Usuário que entregou"
        value={valores.responsavelUsuarioId ? String(valores.responsavelUsuarioId) : ''}
        onChange={(v) => alterar('responsavelUsuarioId', Number(v))}
        opcoes={usuarios}
        erro={erros.responsavelUsuarioId}
      />
      <Input
        id="emprestimo-saida"
        label="Data de saída"
        type="date"
        value={valores.dataSaida}
        onChange={(v) => alterar('dataSaida', v)}
        erro={erros.dataSaida}
        required
      />
      <Input
        id="emprestimo-observacao"
        label="Observação"
        value={valores.observacao ?? ''}
        onChange={(v) => alterar('observacao', v)}
        erro={erros.observacao}
      />
    </>
  );
}

export interface AcaoDevolucaoProps {
  emprestimo: EmprestimoDTO;
  recarregar: () => Promise<void>;
  notificar: (tipo: ToastTipo, mensagem: string) => void;
}

export function AcaoDevolucao({ emprestimo, recarregar, notificar }: AcaoDevolucaoProps): React.JSX.Element | null {
  const { pode } = useSessao();
  const [processando, setProcessando] = useState(false);

  if (emprestimo.dataDevolucao || !pode('gerenciarEmprestimos')) {
    return null;
  }

  async function devolver(): Promise<void> {
    setProcessando(true);
    const resposta = await api.emprestimo.devolver({ id: emprestimo.id, dataDevolucao: isoLocal() });
    setProcessando(false);
    if (!resposta.ok) {
      notificar('erro', mensagemAmigavel(resposta.erro));
      return;
    }
    notificar('sucesso', 'Devolução registrada.');
    await recarregar();
  }

  return (
    <Button size="sm" variant="fantasma" onClick={() => void devolver()} disabled={processando}>
      Registrar devolução
    </Button>
  );
}

export function EmprestimosPage(): React.JSX.Element {
  const alunos = useLista(carregarAlunos);
  const instrumentos = useLista(carregarInstrumentos);
  const usuarios = useLista(carregarUsuarios);
  const nomeAluno = new Map(alunos.itens.map((a) => [a.id, a.nome]));
  const nomeInstrumento = new Map(instrumentos.itens.map((i) => [i.id, i.nome]));

  const colunas: readonly Coluna<EmprestimoDTO>[] = [
    {
      chave: 'instrumento',
      titulo: 'Instrumento',
      renderizar: (e) => <strong>{nomeInstrumento.get(e.instrumentoId) ?? `ID ${e.instrumentoId}`}</strong>,
      ordenarPor: (e) => nomeInstrumento.get(e.instrumentoId) ?? ''
    },
    {
      chave: 'aluno',
      titulo: 'Aluno',
      renderizar: (e) => nomeAluno.get(e.alunoId) ?? `ID ${e.alunoId}`
    },
    { chave: 'saida', titulo: 'Saída', renderizar: (e) => formatoData(e.dataSaida), ordenarPor: (e) => e.dataSaida },
    {
      chave: 'previsao',
      titulo: 'Previsão',
      renderizar: (e) => (e.previsaoDevolucao ? formatoData(e.previsaoDevolucao) : '—'),
      ordenarPor: (e) => e.previsaoDevolucao ?? ''
    },
    {
      chave: 'prazo',
      titulo: 'Prazo',
      renderizar: (e) =>
        e.atrasado ? (
          <Badge texto="Em atraso" tom="perigo" />
        ) : e.dataDevolucao ? (
          <Badge texto="Devolvido" tom="neutro" />
        ) : (
          <Badge texto="No prazo" tom="sucesso" />
        ),
      ordenarPor: (e) => (e.atrasado ? 'atrasado' : e.dataDevolucao ? 'devolvido' : 'no-prazo')
    },
    {
      chave: 'devolucao',
      titulo: 'Devolução',
      renderizar: (e) =>
        e.dataDevolucao ? (
          formatoData(e.dataDevolucao)
        ) : (
          <Badge texto="Em aberto" tom="aviso" />
        )
    }
  ];

  return (
    <CrudPage<EmprestimoDTO, CriarEmprestimoInput>
      titulo="Empréstimos"
      subtitulo="Saídas e devoluções do patrimônio. A previsão é de 7 dias e o atraso é calculado pelo serviço."
      rotuloItem={(e) => nomeInstrumento.get(e.instrumentoId) ?? `empréstimo #${e.id}`}
      api={api.emprestimo}
      colunas={colunas}
      chave={(e) => e.id}
      pesquisavel={(e) => `${nomeInstrumento.get(e.instrumentoId) ?? ''} ${nomeAluno.get(e.alunoId) ?? ''}`}
      valoresParaCriar={vazio}
      valoresParaEditar={paraEdicao}
      normalizar={normalizar}
      renderizarFormulario={(campos) => (
        <Formulario
          {...campos}
          alunos={opcoesDe(alunos.itens, (a) => a.nome)}
          instrumentos={opcoesDe(instrumentos.itens, (i) => i.nome)}
          usuarios={opcoesDe(usuarios.itens, (u) => u.nome)}
        />
      )}
      acoes={{ criar: 'gerenciarEmprestimos', excluir: 'excluirEmprestimo' }}
      acoesAdicionais={(emprestimo, recarregar, notificar) => (
        <AcaoDevolucao emprestimo={emprestimo} recarregar={recarregar} notificar={notificar} />
      )}
      rotuloExcluir="Excluir"
      mensagemExcluir={(e) =>
        `Excluir o empréstimo de ${nomeInstrumento.get(e.instrumentoId) ?? 'instrumento'}? A disponibilidade será recalculada pelo serviço.`
      }
      placeholderBusca="Buscar por instrumento ou aluno…"
    />
  );
}
