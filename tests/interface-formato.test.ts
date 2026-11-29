import { describe, expect, it } from 'vitest';
import {
  centavosParaTexto,
  formatoCotacao,
  formatoData,
  formatoMoeda,
  mascaraCep,
  mascararEmail,
  mascararIdentificador,
  mascaraTelefone,
  rotuloDiaSemana,
  somenteDigitos,
  textoParaCentavos
} from '../src/renderer/lib/formato';

const semNaoQuebravel = (valor: string): string => valor.replace(/\u00a0/g, ' ');

describe('formatação pt-BR da interface', () => {
  it('formata moeda em reais a partir de centavos', () => {
    expect(semNaoQuebravel(formatoMoeda(12345))).toBe('R$ 123,45');
    expect(centavosParaTexto(12345)).toBe('123,45');
  });

  it('formata cotação em micros com seis casas', () => {
    expect(semNaoQuebravel(formatoCotacao(5_432_100_000))).toBe('5.432,100000');
  });

  it('formata data ISO e horário sem alterar o conteúdo', () => {
    expect(formatoData('2026-11-29T10:30:00.000Z')).toBe('29/11/2026');
    expect(formatoData('inválida')).toBe('inválida');
  });

  it('aplica máscaras de CEP e telefone', () => {
    expect(mascaraCep('123456789')).toBe('12345-678');
    expect(mascaraCep('1234')).toBe('1234');
    expect(mascaraTelefone('11987654321')).toBe('(11) 98765-4321');
    expect(mascaraTelefone('1133334444')).toBe('(11) 3333-4444');
    expect(somenteDigitos('12.345-678')).toBe('12345678');
  });

  it('converte texto digitado para centavos sem ponto flutuante', () => {
    expect(textoParaCentavos('1.234,56')).toBe(123456);
    expect(textoParaCentavos('R$ 10,00')).toBe(1000);
    expect(textoParaCentavos('abc')).toBeNull();
    expect(textoParaCentavos('10,999')).toBeNull();
  });

  it('mascara dados pessoais e nomeia dias da semana', () => {
    expect(mascararEmail('anna@escola.com')).toBe('a***@escola.com');
    expect(mascararIdentificador('123456789')).toBe('••••6789');
    expect(rotuloDiaSemana(1)).toBe('Segunda-feira');
    expect(rotuloDiaSemana(99)).toBe('—');
  });
});
