/** Relógio injetável: permite testar atrasos e validades sem depender da data real. */
export interface Relogio {
  agoraIso(): string;
  hoje(): string;
}

export const relogioDoSistema: Relogio = {
  agoraIso: () => new Date().toISOString(),
  hoje: () => new Date().toISOString().slice(0, 10)
};

/** Soma dias a uma data ISO sem fuso horário, mantendo o formato YYYY-MM-DD. */
export function somarDias(data: string, dias: number): string {
  const milissegundos = Date.parse(`${data}T00:00:00Z`);
  if (!Number.isFinite(milissegundos)) {
    return data;
  }
  return new Date(milissegundos + dias * 86_400_000).toISOString().slice(0, 10);
}

/** Subtrai anos de uma data ISO; 29/02 vira 28/02 em ano não bissexto. */
export function subtrairAnos(data: string, anos: number): string {
  const [anoTexto, mesTexto, diaTexto] = data.split('-');
  if (!anoTexto || !mesTexto || !diaTexto) {
    return data;
  }
  const ano = Number(anoTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  if (![ano, mes, dia].every(Number.isFinite)) {
    return data;
  }
  const anoAlvo = ano - anos;
  const ultimoDia = new Date(Date.UTC(anoAlvo, mes, 0)).getUTCDate();
  const diaAlvo = Math.min(dia, ultimoDia);
  return `${anoAlvo}-${String(mes).padStart(2, '0')}-${String(diaAlvo).padStart(2, '0')}`;
}

export function diasEntre(inicio: string, fim: string): number {
  const msPorDia = 86_400_000;
  const inicioMs = Date.parse(`${inicio}T00:00:00Z`);
  const fimMs = Date.parse(`${fim}T00:00:00Z`);
  if (!Number.isFinite(inicioMs) || !Number.isFinite(fimMs)) {
    return 0;
  }
  return Math.max(0, Math.round((fimMs - inicioMs) / msPorDia));
}
