import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { EmptyState, ErrorState, Skeleton } from './Feedback';
import styles from './Tabela.module.css';

type Alinhamento = 'esquerda' | 'direita' | 'centro';

const ALINHAMENTO_CSS: Record<Alinhamento, 'left' | 'right' | 'center'> = {
  esquerda: 'left',
  direita: 'right',
  centro: 'center'
};

export interface Coluna<T> {
  chave: string;
  titulo: string;
  largura?: string;
  alinhar?: Alinhamento;
  renderizar: (item: T) => ReactNode;
  ordenarPor?: (item: T) => string | number;
}

export interface TabelaProps<T> {
  colunas: readonly Coluna<T>[];
  itens: readonly T[];
  chave: (item: T) => string | number;
  estado: 'carregando' | 'vazio' | 'erro' | 'pronto';
  mensagemVazia?: string;
  acaoVazia?: ReactNode;
  mensagemErro?: string;
  onTentarNovamente?: () => void;
  aoClicarLinha?: (item: T) => void;
  acoes?: (item: T) => ReactNode;
  legenda?: string;
}

export function Tabela<T>({
  colunas,
  itens,
  chave,
  estado,
  mensagemVazia = 'Nenhum registro encontrado.',
  acaoVazia,
  mensagemErro,
  onTentarNovamente,
  aoClicarLinha,
  acoes,
  legenda
}: TabelaProps<T>): React.JSX.Element {
  const [chaveOrdenada, setChaveOrdenada] = useState<string | undefined>(undefined);
  const [ascendente, setAscendente] = useState(true);

  const itensOrdenados = useMemo(() => {
    const coluna = colunas.find((item) => item.chave === chaveOrdenada && item.ordenarPor);
    const ordenarPor = coluna?.ordenarPor;
    if (!ordenarPor) {
      return itens;
    }
    const copia = [...itens].sort((a, b) => {
      const valorA = ordenarPor(a);
      const valorB = ordenarPor(b);
      const comparacao =
        typeof valorA === 'number' && typeof valorB === 'number'
          ? valorA - valorB
          : String(valorA).localeCompare(String(valorB), 'pt-BR');
      return ascendente ? comparacao : -comparacao;
    });
    return copia;
  }, [ascendente, chaveOrdenada, colunas, itens]);

  const totalColunas = colunas.length + (acoes ? 1 : 0);
  const vazia = estado === 'vazio' || (estado === 'pronto' && itens.length === 0);

  function alternarOrdenacao(coluna: Coluna<T>): void {
    if (!coluna.ordenarPor) {
      return;
    }
    if (chaveOrdenada === coluna.chave) {
      setAscendente((anterior) => !anterior);
    } else {
      setChaveOrdenada(coluna.chave);
      setAscendente(true);
    }
  }

  return (
    <div className={styles.envoltorio}>
      <table className={styles.tabela}>
        {legenda ? <caption>{legenda}</caption> : null}
        <thead>
          <tr>
            {colunas.map((coluna) => (
              <th
                key={coluna.chave}
                scope="col"
                style={{
                  width: coluna.largura,
                  textAlign: coluna.alinhar ? ALINHAMENTO_CSS[coluna.alinhar] : 'left'
                }}
                aria-sort={
                  chaveOrdenada === coluna.chave
                    ? ascendente
                      ? 'ascending'
                      : 'descending'
                    : undefined
                }
              >
                {coluna.ordenarPor ? (
                  <button
                    type="button"
                    className={styles.ordenar}
                    onClick={() => alternarOrdenacao(coluna)}
                  >
                    {coluna.titulo}
                  </button>
                ) : (
                  coluna.titulo
                )}
              </th>
            ))}
            {acoes ? <th scope="col">Ações</th> : null}
          </tr>
        </thead>
        <tbody>
          {estado === 'carregando' ? (
            <tr>
              <td colSpan={totalColunas}>
                <Skeleton linhas={4} />
              </td>
            </tr>
          ) : estado === 'erro' ? (
            <tr>
              <td colSpan={totalColunas}>
                <ErrorState
                  mensagem={mensagemErro ?? 'Não foi possível carregar a lista.'}
                  onTentarNovamente={onTentarNovamente}
                />
              </td>
            </tr>
          ) : vazia ? (
            <tr>
              <td colSpan={totalColunas}>
                <EmptyState titulo={mensagemVazia} acao={acaoVazia} />
              </td>
            </tr>
          ) : (
            itensOrdenados.map((item) => (
              <tr
                key={chave(item)}
                className={aoClicarLinha ? styles.linhaClicavel : undefined}
                tabIndex={aoClicarLinha ? 0 : undefined}
                onClick={aoClicarLinha ? () => aoClicarLinha(item) : undefined}
                onKeyDown={
                  aoClicarLinha
                    ? (evento) => {
                        if (evento.key === 'Enter' || evento.key === ' ') {
                          evento.preventDefault();
                          aoClicarLinha(item);
                        }
                      }
                    : undefined
                }
              >
                {colunas.map((coluna) => (
                  <td
                    key={coluna.chave}
                    style={{
                      textAlign: coluna.alinhar ? ALINHAMENTO_CSS[coluna.alinhar] : 'left'
                    }}
                  >
                    {coluna.renderizar(item)}
                  </td>
                ))}
                {acoes ? (
                  <td onClick={(evento) => evento.stopPropagation()}>{acoes(item)}</td>
                ) : null}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
