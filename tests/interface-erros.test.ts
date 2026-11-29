import { describe, expect, it } from 'vitest';
import type { ErroApp } from '../src/shared/tipos';
import { camposDoErro, mensagemAmigavel } from '../src/renderer/lib/erros';

describe('tradução segura de erros para a interface', () => {
  it('usa mensagem genérica para autenticação e erro interno', () => {
    const autenticacao: ErroApp = {
      codigo: 'NAO_AUTENTICADO',
      mensagem: 'Senha inválida para kauaichikawa5221@gmail.com'
    };
    expect(mensagemAmigavel(autenticacao)).toBe('E-mail ou senha incorretos.');
    expect(mensagemAmigavel({ codigo: 'INTERNO', mensagem: 'at /src/main/index.ts:42' })).not.toContain(
      '/src/main'
    );
  });

  it('extrai campos de VALIDATION_ERROR sem expor valores estranhos', () => {
    const erro: ErroApp = {
      codigo: 'VALIDATION_ERROR',
      mensagem: 'Payload inválido.',
      detalhes: { email: 'Invalid email', cep: 123, nome: 'too_small' }
    };
    const campos = camposDoErro(erro);
    expect(campos.email).toBe('Informe um e-mail válido.');
    expect(campos.cep).toBe('Verifique este campo.');
    expect(campos.nome).toBe('Valor muito curto ou menor que o permitido.');
  });

  it('não devolve campos para outros códigos de erro', () => {
    expect(camposDoErro({ codigo: 'CONFLITO', mensagem: 'duplicado' })).toEqual({});
  });
});
