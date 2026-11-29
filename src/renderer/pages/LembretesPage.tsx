import { useState } from 'react';
import type { RegistroLembreteDTO, ResumoLembretesDTO } from '../../shared/tipos';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  SectionTitle,
  Skeleton,
  StatCard,
  Tabela,
  ToastContainer,
  type Coluna
} from '../components';
import { useSessao } from '../hooks/useSessao';
import { useToasts } from '../hooks/useToasts';
import { tomStatusLembrete } from '../lib/badges';
import { api } from '../lib/clienteApi';
import { mensagemAmigavel } from '../lib/erros';
import { formatoData } from '../lib/formato';
import styles from './LembretesPage.module.css';

const STATUS: Record<RegistroLembreteDTO['status'], string> = {
  enviado: 'Enviado',
  falhou: 'Falhou',
  dry_run: 'Simulação',
  pulado: 'Pulado'
};

const colunas: readonly Coluna<RegistroLembreteDTO>[] = [
  { chave: 'aula', titulo: 'Aula', renderizar: (r) => `#${r.aulaId}`, ordenarPor: (r) => r.aulaId },
  { chave: 'aluno', titulo: 'Aluno', renderizar: (r) => `#${r.alunoId}`, ordenarPor: (r) => r.alunoId },
  {
    chave: 'status',
    titulo: 'Status',
    renderizar: (r) => <Badge texto={STATUS[r.status]} tom={tomStatusLembrete(r.status)} />
  },
  { chave: 'tentativas', titulo: 'Tentativas', renderizar: (r) => String(r.tentativas), alinhar: 'centro' },
  {
    chave: 'enviadoEm',
    titulo: 'Enviado em',
    renderizar: (r) => (r.enviadoEm ? formatoData(r.enviadoEm) : '—'),
    ordenarPor: (r) => r.enviadoEm ?? ''
  }
];

type EstadoProcessamento = 'idle' | 'carregando' | 'erro' | 'pronto';

export function LembretesPage(): React.JSX.Element {
  const { pode } = useSessao();
  const toasts = useToasts();
  const [dryRun, setDryRun] = useState(true);
  const [estado, setEstado] = useState<EstadoProcessamento>('idle');
  const [resumo, setResumo] = useState<ResumoLembretesDTO | undefined>(undefined);
  const [erro, setErro] = useState<string | undefined>(undefined);
  const [confirmando, setConfirmando] = useState(false);

  const [aulaFiltro, setAulaFiltro] = useState('');
  const [registros, setRegistros] = useState<RegistroLembreteDTO[]>([]);
  const [estadoLog, setEstadoLog] = useState<EstadoProcessamento>('idle');
  const [erroLog, setErroLog] = useState<string | undefined>(undefined);

  async function processar(simulacao: boolean): Promise<void> {
    setEstado('carregando');
    setErro(undefined);
    const resposta = await api.lembrete.processarAmanha({ dryRun: simulacao });
    if (!resposta.ok) {
      const mensagem = mensagemAmigavel(resposta.erro);
      setErro(mensagem);
      setEstado('erro');
      toasts.adicionar('erro', mensagem);
      return;
    }
    setResumo(resposta.dados);
    setEstado('pronto');
    toasts.adicionar('sucesso', simulacao ? 'Simulação concluída.' : 'Envio de lembretes concluído.');
    await carregarLog();
  }

  async function carregarLog(): Promise<void> {
    setEstadoLog('carregando');
    setErroLog(undefined);
    const resposta = await api.lembrete.listar(
      aulaFiltro.trim() === '' ? {} : { aulaId: Number(aulaFiltro) }
    );
    if (!resposta.ok) {
      setErroLog(mensagemAmigavel(resposta.erro));
      setEstadoLog('erro');
      return;
    }
    setRegistros(resposta.dados);
    setEstadoLog('pronto');
  }

  return (
    <>
      <SectionTitle
        titulo="Lembretes"
        subtitulo="Mensagens de aulas de amanhã. Simulação não envia nada; o processamento é feito pelo serviço."
      />

      <Card titulo="Processar lembretes de amanhã">
        <Checkbox
          id="lembrete-dryrun"
          label="Simular (dry run)"
          checked={dryRun}
          onChange={setDryRun}
          descricao="Na simulação, nenhuma mensagem é enviada aos alunos."
        />
        <Button
          variant={dryRun ? 'secundario' : 'perigo'}
          onClick={() => (dryRun ? void processar(true) : setConfirmando(true))}
          loading={estado === 'carregando'}
          disabled={!dryRun && !pode('processarLembretes')}
        >
          {dryRun ? 'Simular processamento' : 'Processar envios'}
        </Button>
        {!dryRun && !pode('processarLembretes') ? (
          <p>Você pode simular, mas não processar envios reais.</p>
        ) : null}
        {estado === 'erro' ? <ErrorState mensagem={erro ?? 'Falha ao processar.'} /> : null}
      </Card>

      {resumo && estado === 'pronto' ? (
        <div className={styles.cards}>
          <StatCard titulo="Processadas" valor={resumo.processadas} estado="pronto" />
          <StatCard titulo="Enviadas" valor={resumo.enviadas} estado="pronto" />
          <StatCard titulo="Falhas" valor={resumo.falhas} estado="pronto" />
          <StatCard titulo="Puladas" valor={resumo.puladas} estado="pronto" />
          <StatCard titulo="Modo" valor={resumo.dryRun ? 'Simulação' : 'Envio real'} estado="pronto" />
        </div>
      ) : null}

      <Card
        titulo="Log de lembretes"
        acao={
          pode('verLogLembretes') ? (
            <Button onClick={() => void carregarLog()} loading={estadoLog === 'carregando'}>
              Carregar log
            </Button>
          ) : null
        }
      >
        {pode('verLogLembretes') ? (
          <>
            <div className="campoComAcao">
              <Input
                id="lembrete-aula-filtro"
                label="Filtrar por ID da aula"
                value={aulaFiltro}
                onChange={setAulaFiltro}
                inputMode="numeric"
                placeholder="Todas"
              />
            </div>
            {estadoLog === 'idle' ? (
              <EmptyState titulo="Log ainda não carregado" descricao="Clique em Carregar log para ver os registros." />
            ) : estadoLog === 'carregando' ? (
              <Skeleton linhas={3} />
            ) : estadoLog === 'erro' ? (
              <ErrorState mensagem={erroLog ?? 'Não foi possível carregar o log.'} onTentarNovamente={() => void carregarLog()} />
            ) : (
              <Tabela<RegistroLembreteDTO>
                colunas={colunas}
                itens={registros}
                chave={(r) => r.id}
                estado="pronto"
                mensagemVazia="Nenhum registro de lembrete para este filtro."
                legenda={`${registros.length} registro(s)`}
              />
            )}
          </>
        ) : (
          <p>Você não tem permissão para visualizar este log.</p>
        )}
      </Card>

      <ConfirmDialog
        aberto={confirmando}
        titulo="Processar envios reais"
        mensagem="Isto enviará mensagens de verdade aos alunos com consentimento ativo. Deseja continuar?"
        rotuloConfirmar="Processar"
        perigo
        onConfirmar={() => {
          setConfirmando(false);
          void processar(false);
        }}
        onCancelar={() => setConfirmando(false)}
      />
      <ToastContainer itens={toasts.itens} onFechar={toasts.fechar} />
    </>
  );
}
