// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CrudApi, Resposta } from '../src/shared/tipos';
import { Input, type Coluna } from '../src/renderer/components/Form';
import { CrudPage, type CamposFormulario } from '../src/renderer/features/CrudPage';

vi.mock('../src/renderer/hooks/useSessao', () => ({
  useSessao: () => ({
    usuario: { id: 1, nome: 'Anna', perfil: 'admin' },
    perfil: 'admin',
    definirUsuario: () => undefined,
    pode: () => true
  })
}));

interface Item {
  id: number;
  nome: string;
}

const colunas: readonly Coluna<Item>[] = [
  { chave: 'nome', titulo: 'Nome', renderizar: (item) => item.nome, ordenarPor: (item) => item.nome }
];

function criarApi(lista: Item[]): CrudApi<Item, { nome: string }, Partial<{ nome: string }>> {
  return {
    listar: vi.fn(async () => ({ ok: true, dados: lista }) as Resposta<Item[]>),
    obter: vi.fn(async () => ({ ok: true, dados: lista[0] }) as Resposta<Item>),
    criar: vi.fn(async (input: { nome: string }) => ({
      ok: true,
      dados: { id: 9, nome: input.nome }
    }) as Resposta<Item>),
    atualizar: vi.fn(async (input: Partial<{ nome: string }> & { id: number }) => ({
      ok: true,
      dados: { id: input.id, nome: input.nome ?? 'Editado' }
    }) as Resposta<Item>),
    excluir: vi.fn(async () => ({ ok: true, dados: { id: 1 } }) as Resposta<{ id: number }>)
  };
}

function Formulario({ valores, alterar }: CamposFormulario<{ nome: string }>): React.JSX.Element {
  return (
    <Input id="nome" label="Nome" value={valores.nome} onChange={(valor) => alterar('nome', valor)} required />
  );
}

function renderizar(api: ReturnType<typeof criarApi>): void {
  render(
    <CrudPage<Item, { nome: string }>
      titulo="Itens"
      rotuloItem={(item) => item.nome}
      api={api}
      colunas={colunas}
      chave={(item) => item.id}
      pesquisavel={(item) => item.nome}
      valoresParaCriar={() => ({ nome: '' })}
      valoresParaEditar={(item) => ({ nome: item.nome })}
      renderizarFormulario={(campos) => <Formulario {...campos} />}
      acoes={{ criar: 'gerenciarEstrutura', excluir: 'excluirEstrutura' }}
      rotuloExcluir="Arquivar"
    />
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('página genérica de cadastro', () => {
  it('mostra carregando, lista e filtra por busca', async () => {
    const api = criarApi([
      { id: 1, nome: 'Piano' },
      { id: 2, nome: 'Violão' }
    ]);
    renderizar(api);

    await waitFor(() => expect(screen.getByText('Piano')).not.toBeNull());
    expect(screen.getByText(/2 registro/)).not.toBeNull();

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'viol' } });
    expect(screen.queryByText('Piano')).toBeNull();
    expect(screen.getByText('Violão')).not.toBeNull();
  });

  it('oferece criação no estado vazio', async () => {
    const api = criarApi([]);
    renderizar(api);
    await waitFor(() => expect(screen.getByText(/Nenhum registro de itens/)).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar o primeiro' }));
    expect(screen.getByRole('dialog')).not.toBeNull();
  });

  it('mostra erro de listagem e permite tentar novamente', async () => {
    const api = criarApi([]);
    api.listar
      .mockResolvedValueOnce({ ok: false, erro: { codigo: 'INTERNO', mensagem: 'at /src/main/index.ts' } })
      .mockResolvedValueOnce({ ok: true, dados: [{ id: 1, nome: 'Piano' }] });
    renderizar(api);

    await waitFor(() => expect(screen.getByRole('alert').textContent).not.toContain('/src/main'));
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() => expect(screen.getByText('Piano')).not.toBeNull());
    expect(api.listar).toHaveBeenCalledTimes(2);
  });

  it('cria registro e recarrega a lista', async () => {
    const api = criarApi([{ id: 1, nome: 'Piano' }]);
    renderizar(api);
    await waitFor(() => expect(screen.getByText('Piano')).not.toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Novo' }));
    fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: 'Violão' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(api.criar).toHaveBeenCalledWith({ nome: 'Violão' }));
    await waitFor(() => expect(api.listar).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('status').textContent).toContain('criado com sucesso');
  });

  it('pede confirmação antes de arquivar', async () => {
    const api = criarApi([{ id: 1, nome: 'Piano' }]);
    renderizar(api);
    await waitFor(() => expect(screen.getByText('Piano')).not.toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Arquivar' }));
    expect(screen.getByText(/Tem certeza de que deseja arquivar/)).not.toBeNull();
    expect(api.excluir).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByRole('button', { name: 'Arquivar' })[1]);
    await waitFor(() => expect(api.excluir).toHaveBeenCalledWith(1));
  });
});
