// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UsuarioDTO } from '../src/shared/tipos';
import { ProvedorSessao } from '../src/renderer/hooks/useSessao';
import { LoginPage } from '../src/renderer/pages/LoginPage';

const { apiMock } = vi.hoisted(() => ({
  apiMock: {
    auth: {
      login: vi.fn(),
      logout: vi.fn(),
      sessao: vi.fn()
    }
  }
}));

vi.mock('../src/renderer/lib/clienteApi', () => ({ api: apiMock }));

const usuario: UsuarioDTO = {
  id: 1,
  nome: 'Anna',
  email: 'anna@escola.com',
  perfil: 'admin',
  ativo: true,
  criadoEm: '2026-01-01'
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function preencher(): void {
  fireEvent.change(screen.getByLabelText(/E-mail/i), {
    target: { value: 'anna@escola.com' }
  });
  fireEvent.change(screen.getByLabelText(/Senha/i), {
    target: { value: 'senha-segura-123' }
  });
}

describe('tela de login', () => {
  it('envia credenciais e consulta a sessão após sucesso', async () => {
    apiMock.auth.login.mockResolvedValue({ ok: true, dados: usuario });
    apiMock.auth.sessao.mockResolvedValue({ ok: true, dados: usuario });

    render(
      <ProvedorSessao>
        <LoginPage />
      </ProvedorSessao>
    );
    preencher();
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(apiMock.auth.login).toHaveBeenCalledOnce());
    expect(apiMock.auth.login).toHaveBeenCalledWith({
      email: 'anna@escola.com',
      senha: 'senha-segura-123'
    });
    await waitFor(() => expect(apiMock.auth.sessao).toHaveBeenCalledOnce());
  });

  it('mostra mensagem genérica e limpa a senha quando o login falha', async () => {
    apiMock.auth.login.mockResolvedValue({
      ok: false,
      erro: { codigo: 'NAO_AUTENTICADO', mensagem: 'existente: senha errada' }
    });

    render(
      <ProvedorSessao>
        <LoginPage />
      </ProvedorSessao>
    );
    preencher();
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('E-mail ou senha incorretos.')
    );
    expect(screen.getByRole('alert').textContent).not.toContain('existente');
    expect((screen.getByLabelText(/Senha/i) as HTMLInputElement).value).toBe('');
  });
});
