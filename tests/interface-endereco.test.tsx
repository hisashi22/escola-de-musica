// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EnderecoFields, type CamposEndereco } from '../src/renderer/features/EnderecoFields';

const { consultar } = vi.hoisted(() => ({ consultar: vi.fn() }));

vi.mock('../src/renderer/lib/clienteApi', () => ({
  api: { cep: { consultar } }
}));

const vazio: CamposEndereco = {
  cep: '',
  logradouro: '',
  numero: '',
  bairro: '',
  cidade: '',
  uf: ''
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('campos de endereço com consulta de CEP', () => {
  it('aplica máscara e impede consulta com CEP incompleto', () => {
    const aoAlterar = vi.fn();
    render(<EnderecoFields valores={vazio} aoAlterar={aoAlterar} />);

    fireEvent.change(screen.getByLabelText(/CEP/), { target: { value: '123456789' } });
    expect(aoAlterar).toHaveBeenCalledWith('cep', '12345-678');

    fireEvent.click(screen.getByRole('button', { name: 'Buscar endereço' }));
    expect(screen.getByRole('alert').textContent).toContain('8 números');
    expect(consultar).not.toHaveBeenCalled();
  });

  it('preenche endereço preservando número e complemento', async () => {
    consultar.mockResolvedValue({
      ok: true,
      dados: {
        cep: '12345678',
        logradouro: 'Rua das Flores',
        complemento: 'Apto 2',
        bairro: 'Centro',
        cidade: 'São Paulo',
        uf: 'SP'
      }
    });

    let valores = vazio;
    function Teste(): React.JSX.Element {
      const [estado, definir] = useState<CamposEndereco>(vazio);
      valores = estado;
      return (
        <EnderecoFields
          valores={estado}
          aoAlterar={(campo, valor) => definir((anterior) => ({ ...anterior, [campo]: valor }))}
        />
      );
    }

    render(<Teste />);
    fireEvent.change(screen.getByLabelText(/CEP/), { target: { value: '12345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar endereço' }));

    await waitFor(() => expect(consultar).toHaveBeenCalledWith({ cep: '12345678' }));
    await waitFor(() => expect(valores.logradouro).toBe('Rua das Flores'));
    expect(valores.bairro).toBe('Centro');
    expect(valores.cidade).toBe('São Paulo');
    expect(valores.uf).toBe('SP');
    expect(valores.complemento).toBe('Apto 2');
  });

  it('mostra erro seguro quando o CEP não é encontrado', async () => {
    consultar.mockResolvedValue({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO', mensagem: 'ViaCEP: 404 em /ws/12345678/json' }
    });

    render(<EnderecoFields valores={{ ...vazio, cep: '12345678' }} aoAlterar={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Buscar endereço' }));

    await waitFor(() => expect(consultar).toHaveBeenCalledWith({ cep: '12345678' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).not.toContain('/ws/'));
  });
});
