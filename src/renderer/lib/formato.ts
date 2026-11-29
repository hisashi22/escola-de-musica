/** Formatação e máscaras pt-BR. Funções puras: sem React, sem IPC, sem regra de negócio. */

const formatoReais = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL'
});

const formatoNumero6 = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 6,
  maximumFractionDigits: 6
});

const DIAS_DA_SEMANA: readonly string[] = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado'
];

/** Valores monetários do domínio chegam em centavos. */
export function formatoMoeda(centavos: number): string {
  return formatoReais.format(centavos / 100);
}

/** Exibe a cotação USD→BRL vinda em micros (6 casas decimais). */
export function formatoCotacao(micros: number): string {
  return formatoNumero6.format(micros / 1_000_000);
}

/** ISO `yyyy-mm-dd` (ou `yyyy-mm-ddT...`) para `dd/mm/aaaa`. */
export function formatoData(iso: string): string {
  const partes = iso.slice(0, 10).split('-');
  const ano = partes[0];
  const mes = partes[1];
  const dia = partes[2];
  if (!ano || !mes || !dia) {
    return iso;
  }
  return `${dia}/${mes}/${ano}`;
}

export function formatoHora(hhmm: string): string {
  return /^\d{2}:\d{2}$/.test(hhmm) ? hhmm : '--:--';
}

/** Data local em `yyyy-mm-dd` (sem conversão UTC), usada para comparar aulas do dia. */
export function isoLocal(offsetDias = 0): string {
  const data = new Date();
  data.setDate(data.getDate() + offsetDias);
  const ano = String(data.getFullYear()).padStart(4, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

export function mascaraCep(valor: string): string {
  const digitos = somenteDigitos(valor).slice(0, 8);
  return digitos.length > 5 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : digitos;
}

export function mascaraTelefone(valor: string): string {
  const digitos = somenteDigitos(valor).slice(0, 11);
  if (digitos.length === 0) {
    return '';
  }
  if (digitos.length <= 2) {
    return `(${digitos}`;
  }
  if (digitos.length <= 6) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  }
  if (digitos.length <= 10) {
    const parte = digitos.slice(2);
    return `(${digitos.slice(0, 2)}) ${parte.slice(0, 4)}-${parte.slice(4)}`;
  }
  const parte = digitos.slice(2);
  return `(${digitos.slice(0, 2)}) ${parte.slice(0, 5)}-${parte.slice(5)}`;
}

/** Converte texto digitado (ex.: "1.234,56") para centavos. `null` se inválido. */
export function textoParaCentavos(valor: string): number | null {
  const normalizado = valor
    .replace(/R\$/gi, '')
    .replace(/\s/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  if (normalizado === '' || !/^\d+(\.\d{1,2})?$/.test(normalizado)) {
    return null;
  }
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? Math.round(numero * 100) : null;
}

/** Centavos para texto de input (sem símbolo de moeda). */
export function centavosParaTexto(centavos: number): string {
  return (centavos / 100).toFixed(2).replace('.', ',');
}

export function rotuloDiaSemana(dia: number): string {
  return DIAS_DA_SEMANA[dia] ?? '—';
}

export function mascararEmail(email: string): string {
  const arroba = email.indexOf('@');
  if (arroba <= 1) {
    return '***';
  }
  const inicio = email.slice(0, 1);
  const dominio = email.slice(arroba);
  return `${inicio}***${dominio}`;
}

/** chat_id é dado pessoal: na listagem mostramos só o final. */
export function mascararIdentificador(valor: string): string {
  if (valor.length <= 4) {
    return '••••';
  }
  return `••••${valor.slice(-4)}`;
}
