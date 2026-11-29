// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Input } from '../src/renderer/components/Form';
import { StatCard } from '../src/renderer/components/Feedback';
import { Modal } from '../src/renderer/components/Modal';
import { Tabela } from '../src/renderer/components/Tabela';

afterEach(cleanup);

interface Linha {
  id: number;
  nome: string;
}

const colunas = [
  {
    chave: 'nome',
    titulo: 'Nome',
    renderizar: (linha: Linha) => linha.nome
  }
];

describe('estados visuais dos componentes base', () => {
  it('StatCard mostra carregando sem valor definitivo', () => {
    const { container } = render(
      <StatCard titulo="Alunos ativos" valor={42} estado="carregando" />
    );
    expect(screen.getByText('Alunos ativos')).not.toBeNull();
    expect(screen.queryByText('42')).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('StatCard mostra erro com ação de tentar novamente', () => {
    const tentar = vi.fn();
    render(
      <StatCard
        titulo="Atrasos"
        valor={0}
        estado="erro"
        mensagemErro="Não foi possível carregar os atrasos."
        onTentarNovamente={tentar}
      />
    );
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível carregar');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(tentar).toHaveBeenCalledOnce();
  });

  it('Tabela mostra estado vazio com ação para criar o primeiro item', () => {
    const criar = vi.fn();
    render(
      <Tabela<Linha>
        colunas={colunas}
        itens={[]}
        chave={(linha) => linha.id}
        estado="pronto"
        mensagemVazia="Nenhum aluno cadastrado."
        acaoVazia={<button onClick={criar}>Criar primeiro aluno</button>}
      />
    );
    expect(screen.getByText('Nenhum aluno cadastrado.')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Criar primeiro aluno' }));
    expect(criar).toHaveBeenCalledOnce();
  });

  it('Tabela mostra erro em vez de linhas quando a consulta falha', () => {
    render(
      <Tabela<Linha>
        colunas={colunas}
        itens={[{ id: 1, nome: 'Anna' }]}
        chave={(linha) => linha.id}
        estado="erro"
        mensagemErro="Falha de comunicação."
      />
    );
    expect(screen.getByRole('alert').textContent).toContain('Falha de comunicação.');
    expect(screen.queryByText('Anna')).toBeNull();
  });

  it('Modal fecha com Escape e expõe diálogo acessível', () => {
    const fechar = vi.fn();
    render(<Modal aberto titulo="Novo aluno" onFechar={fechar} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(fechar).toHaveBeenCalledOnce();
  });

  it('Modal não rouba o foco do campo ao digitar em outro campo', () => {
    function FormularioDuplo(): React.JSX.Element {
      const [valores, setValores] = useState({ primeiro: '', segundo: '' });
      return (
        // onFechar inline simula o callback recriado a cada render do CrudPage.
        <Modal aberto titulo="Novo aluno" onFechar={() => undefined}>
          <input
            aria-label="Primeiro"
            value={valores.primeiro}
            onChange={(evento) =>
              setValores((anteriores) => ({ ...anteriores, primeiro: evento.target.value }))
            }
          />
          <input
            aria-label="Segundo"
            value={valores.segundo}
            onChange={(evento) =>
              setValores((anteriores) => ({ ...anteriores, segundo: evento.target.value }))
            }
          />
        </Modal>
      );
    }

    render(<FormularioDuplo />);
    expect(document.activeElement).toBe(screen.getByLabelText('Primeiro'));
    const segundo = screen.getByLabelText('Segundo') as HTMLInputElement;
    segundo.focus();
    fireEvent.change(segundo, { target: { value: 'A' } });
    expect(document.activeElement).toBe(segundo);
    fireEvent.change(segundo, { target: { value: 'Anna' } });
    expect(segundo.value).toBe('Anna');
  });

  it('Input divulga erro de validação por aria e role', () => {
    render(
      <Input
        id="email"
        label="E-mail"
        value=""
        onChange={() => undefined}
        erro="Informe um e-mail válido."
      />
    );
    expect(screen.getByRole('alert').textContent).toContain('e-mail válido');
    expect(document.getElementById('email')?.getAttribute('aria-invalid')).toBe('true');
  });
});
