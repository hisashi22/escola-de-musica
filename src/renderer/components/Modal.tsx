import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Button } from './Form';
import styles from './Modal.module.css';

export interface ModalProps {
  aberto: boolean;
  titulo: string;
  children: ReactNode;
  onFechar: () => void;
  rodape?: ReactNode;
  tamanho?: 'sm' | 'md' | 'lg';
  fecharComEsc?: boolean;
  bloquearFechar?: boolean;
}

export function Modal({
  aberto,
  titulo,
  children,
  onFechar,
  rodape,
  tamanho = 'md',
  fecharComEsc = true,
  bloquearFechar = false
}: ModalProps): React.JSX.Element | null {
  const painel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) {
      return;
    }
    painel.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();

    function aoPressionar(evento: KeyboardEvent): void {
      if (evento.key === 'Escape' && fecharComEsc && !bloquearFechar) {
        onFechar();
      }
    }
    document.addEventListener('keydown', aoPressionar);
    return () => document.removeEventListener('keydown', aoPressionar);
  }, [aberto, bloquearFechar, fecharComEsc, onFechar]);

  if (!aberto) {
    return null;
  }

  return (
    <div
      className={styles.fundo}
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget && !bloquearFechar) {
          onFechar();
        }
      }}
    >
      <div
        ref={painel}
        className={`${styles.painel} ${styles[tamanho]}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal"
      >
        <header className={styles.cabecalho}>
          <h2 id="titulo-modal">{titulo}</h2>
          {bloquearFechar ? null : (
            <button
              type="button"
              className={styles.fechar}
              onClick={onFechar}
              aria-label="Fechar janela"
            >
              ×
            </button>
          )}
        </header>
        <div className={styles.corpo}>{children}</div>
        {rodape ? <footer className={styles.rodape}>{rodape}</footer> : null}
      </div>
    </div>
  );
}

export interface ConfirmDialogProps {
  aberto: boolean;
  titulo: string;
  mensagem: string;
  rotuloConfirmar?: string;
  perigo?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
  loading?: boolean;
}

export function ConfirmDialog({
  aberto,
  titulo,
  mensagem,
  rotuloConfirmar = 'Confirmar',
  perigo = false,
  onConfirmar,
  onCancelar,
  loading = false
}: ConfirmDialogProps): React.JSX.Element | null {
  return (
    <Modal
      aberto={aberto}
      titulo={titulo}
      onFechar={onCancelar}
      tamanho="sm"
      rodape={
        <>
          <Button onClick={onCancelar} disabled={loading}>
            Cancelar
          </Button>
          <Button
            variant={perigo ? 'perigo' : 'primario'}
            onClick={onConfirmar}
            loading={loading}
          >
            {rotuloConfirmar}
          </Button>
        </>
      }
    >
      <p>{mensagem}</p>
    </Modal>
  );
}
