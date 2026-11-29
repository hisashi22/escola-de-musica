import type { ReactNode } from 'react';
import type { Perfil, UsuarioDTO } from '../../shared/tipos';
import { Input } from './Form';
import styles from './Layout.module.css';

export interface ItemNavegacao {
  id: string;
  rotulo: string;
  grupo: 'Geral' | 'Cadastros' | 'Ensino' | 'Financeiro' | 'Operação' | 'Utilitários';
  visivelPara: readonly Perfil[];
}

export interface SidebarProps {
  itens: readonly ItemNavegacao[];
  perfil: Perfil | undefined;
  ativo: string;
  onNavegar: (id: string) => void;
}

const ORDEM_GRUPOS: readonly ItemNavegacao['grupo'][] = [
  'Geral',
  'Cadastros',
  'Ensino',
  'Financeiro',
  'Operação',
  'Utilitários'
];

export function Sidebar({ itens, perfil, ativo, onNavegar }: SidebarProps): React.JSX.Element {
  const visiveis = perfil ? itens.filter((item) => item.visivelPara.includes(perfil)) : [];

  return (
    <nav className={styles.sidebar} aria-label="Navegação principal">
      {ORDEM_GRUPOS.map((grupo) => {
        const doGrupo = visiveis.filter((item) => item.grupo === grupo);
        if (doGrupo.length === 0) {
          return null;
        }
        return (
          <div key={grupo} className={styles.grupo}>
            <p className={styles.grupoTitulo}>{grupo}</p>
            {doGrupo.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`${styles.item} ${ativo === item.id ? styles.ativo : ''}`}
                aria-current={ativo === item.id ? 'page' : undefined}
                onClick={() => onNavegar(item.id)}
              >
                {item.rotulo}
              </button>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

const ROTULOS_PERFIL: Record<Perfil, string> = {
  admin: 'Administrador',
  professor: 'Professor',
  recepcionista: 'Recepção'
};

export interface UserBadgeProps {
  nome: string;
  perfil: Perfil;
}

export function UserBadge({ nome, perfil }: UserBadgeProps): React.JSX.Element {
  return (
    <div className={styles.usuario}>
      <span className={styles.avatar} aria-hidden="true">
        {nome.slice(0, 1).toUpperCase()}
      </span>
      <span>
        <strong>{nome}</strong>
        <small>{ROTULOS_PERFIL[perfil]}</small>
      </span>
    </div>
  );
}

export interface TopbarProps {
  usuario: UsuarioDTO;
  onSair: () => void;
}

export function Topbar({ usuario, onSair }: TopbarProps): React.JSX.Element {
  return (
    <header className={styles.topbar}>
      <span className={styles.marca}>Escola de Música</span>
      <div className={styles.direita}>
        <UserBadge nome={usuario.nome} perfil={usuario.perfil} />
        <button type="button" className={styles.sair} onClick={onSair}>
          Sair
        </button>
      </div>
    </header>
  );
}

export interface SectionTitleProps {
  titulo: string;
  subtitulo?: string;
  acao?: ReactNode;
}

export function SectionTitle({ titulo, subtitulo, acao }: SectionTitleProps): React.JSX.Element {
  return (
    <div className={styles.secao}>
      <div>
        <h1>{titulo}</h1>
        {subtitulo ? <p>{subtitulo}</p> : null}
      </div>
      {acao}
    </div>
  );
}

export interface ToolbarProps {
  busca: string;
  onBusca: (valor: string) => void;
  filtros?: ReactNode;
  acoes?: ReactNode;
  placeholderBusca?: string;
}

export function Toolbar({
  busca,
  onBusca,
  filtros,
  acoes,
  placeholderBusca = 'Buscar…'
}: ToolbarProps): React.JSX.Element {
  return (
    <div className={styles.toolbar}>
      <div className={styles.busca}>
        <Input
          id="busca-lista"
          label="Buscar"
          value={busca}
          onChange={onBusca}
          placeholder={placeholderBusca}
        />
      </div>
      {filtros ? <div className={styles.filtros}>{filtros}</div> : null}
      {acoes ? <div className={styles.acoes}>{acoes}</div> : null}
    </div>
  );
}
