import { describe, expect, it } from 'vitest';
import { CANAIS } from '../src/shared/canais';
import { cepSchema, loginSchema, senhaSchema, traduzirSchema } from '../src/shared/schemas';
import { sanitizar } from '../src/main/seguranca/logger';

describe('fundação', () => {
  it('expõe canais com a convenção dominio:acao', () => {
    expect(CANAIS.ALUNO.CRIAR).toBe('aluno:criar');
    expect(CANAIS.MENSALIDADE_NEGOCIO.CALCULAR_SALDO).toBe('mensalidade:calcularSaldo');
    expect(CANAIS.LEMBRETE.PROCESSAR_AMANHA).toBe('lembrete:processarAmanha');
  });

  it('remove a máscara e valida CEP de 8 dígitos', () => {
    expect(cepSchema.parse('01001-000')).toBe('01001000');
    expect(cepSchema.safeParse('1234').success).toBe(false);
    expect(cepSchema.safeParse('12a45678').success).toBe(false);
  });

  it('rejeita payload de login com campos extras', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', senha: '123' }).success).toBe(true);
    expect(
      loginSchema.safeParse({ email: 'a@b.com', senha: '123', perfil: 'admin' }).success
    ).toBe(false);
  });

  it('rejeita senha fraca', () => {
    expect(senhaSchema.safeParse('123456').success).toBe(false);
    expect(senhaSchema.safeParse('senha123456').success).toBe(false);
    expect(senhaSchema.safeParse('Musica2026!A').success).toBe(true);
  });

  it('rejeita tradução com idiomas iguais', () => {
    expect(
      traduzirSchema.safeParse({ texto: 'andante', idiomaOrigem: 'pt', idiomaDestino: 'pt' }).success
    ).toBe(false);
    expect(
      traduzirSchema.safeParse({ texto: 'andante', idiomaOrigem: 'pt', idiomaDestino: 'en' }).success
    ).toBe(true);
  });

  it('mascara dados sensíveis em logs', () => {
    const resultado = sanitizar({
      senha: 'segredo',
      telegram_chat_id: '12345',
      aninhado: { token: 'abc', nome: 'Escola' }
    });
    expect(resultado).toEqual({
      senha: '[REDACTED]',
      telegram_chat_id: '[REDACTED]',
      aninhado: { token: '[REDACTED]', nome: 'Escola' }
    });
  });
});
