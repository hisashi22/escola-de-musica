import type { ReactNode } from 'react';
import type { ToastItem } from '../hooks/useToasts';
import styles from './Feedback.module.css';

export type BadgeTom = 'neutro' | 'sucesso' | 'aviso' | 'perigo' | 'info';

export interface BadgeProps {
  texto: string;
  tom: BadgeTom;
  title?: string;
}

export function Badge({ texto, tom, title }: BadgeProps): React.JSX.Element {
  return (
    <span className={`${styles.badge} ${styles[tom]}`} title={title}>
      {texto}
    </span>
  );
}

export interface CardProps {
  children: ReactNode;
  titulo?: string;
  acao?: ReactNode;
  className?: string;
}

export function Card({ children, titulo, acao, className }: CardProps): React.JSX.Element {
  return (
    <section className={`${styles.card} ${className ?? ''}`}>
      {titulo || acao ? (
        <header className={styles.cabecalho}>
          {titulo ? <h2>{titulo}</h2> : null}
          {acao}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export interface StatCardProps {
  titulo: string;
  valor: number | string;
  descricao?: string;
  icone?: ReactNode;
  clicavel?: boolean;
  onClick?: () => void;
  estado: 'carregando' | 'vazio' | 'erro' | 'pronto';
  mensagemErro?: string;
  onTentarNovamente?: () => void;
}

export function StatCard({
  titulo,
  valor,
  descricao,
  icone,
  clicavel = false,
  onClick,
  estado,
  mensagemErro,
  onTentarNovamente
}: StatCardProps): React.JSX.Element {
  const conteudo = (() => {
    if (estado === 'carregando') {
      return <Skeleton linhas={2} />;
    }
    if (estado === 'vazio') {
      return <EmptyState titulo="Sem dados" descricao="Nada a exibir por enquanto." />;
    }
    if (estado === 'erro') {
      return (
        <ErrorState
          mensagem={mensagemErro ?? 'Não foi possível carregar este indicador.'}
          onTentarNovamente={onTentarNovamente}
        />
      );
    }
    return (
      <>
        <p className={styles.valor}>{valor}</p>
        {descricao ? <p className={styles.descricao}>{descricao}</p> : null}
      </>
    );
  })();

  const classe = `${styles.card} ${clicavel ? styles.clicavel : ''}`;

  if (clicavel && onClick) {
    return (
      <button type="button" className={classe} onClick={onClick}>
        <span className={styles.titulo}>
          {icone}
          {titulo}
        </span>
        {conteudo}
      </button>
    );
  }

  return (
    <section className={classe}>
      <h3 className={styles.titulo}>
        {icone}
        {titulo}
      </h3>
      {conteudo}
    </section>
  );
}

export interface SkeletonProps {
  linhas?: number;
  altura?: number;
}

export function Skeleton({ linhas = 3, altura = 12 }: SkeletonProps): React.JSX.Element {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      {Array.from({ length: linhas }, (_, indice) => (
        <span
          // eslint-disable-next-line react/no-array-index-key -- elementos puramente decorativos
          key={indice}
          style={{ height: altura }}
        />
      ))}
    </div>
  );
}

export interface EmptyStateProps {
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
}

export function EmptyState({ titulo, descricao, acao }: EmptyStateProps): React.JSX.Element {
  return (
    <div className={styles.estado}>
      <p className={styles.estadoTitulo}>{titulo}</p>
      {descricao ? <p>{descricao}</p> : null}
      {acao}
    </div>
  );
}

export interface ErrorStateProps {
  mensagem: string;
  onTentarNovamente?: () => void;
}

export function ErrorState({ mensagem, onTentarNovamente }: ErrorStateProps): React.JSX.Element {
  return (
    <div className={`${styles.estado} ${styles.estadoErro}`} role="alert">
      <p>{mensagem}</p>
      {onTentarNovamente ? (
        <button type="button" className={styles.linkBotao} onClick={onTentarNovamente}>
          Tentar novamente
        </button>
      ) : null}
    </div>
  );
}

export interface ToastContainerProps {
  itens: readonly ToastItem[];
  onFechar: (id: string) => void;
}

export function ToastContainer({ itens, onFechar }: ToastContainerProps): React.JSX.Element {
  return (
    <div className={styles.toasts} aria-live="polite">
      {itens.map((item) => (
        <div
          key={item.id}
          className={`${styles.toast} ${styles[item.tipo]}`}
          role={item.tipo === 'erro' ? 'alert' : 'status'}
        >
          <span>{item.mensagem}</span>
          <button
            type="button"
            className={styles.fecharToast}
            onClick={() => onFechar(item.id)}
            aria-label="Fechar aviso"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
