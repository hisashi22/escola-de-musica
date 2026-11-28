/** Relógio injetável: permite testar atrasos e validades sem depender da data real. */
export interface Relogio {
  agoraIso(): string;
  hoje(): string;
}

export const relogioDoSistema: Relogio = {
  agoraIso: () => new Date().toISOString(),
  hoje: () => new Date().toISOString().slice(0, 10)
};

export function diasEntre(inicio: string, fim: string): number {
  const msPorDia = 86_400_000;
  const inicioMs = Date.parse(`${inicio}T00:00:00Z`);
  const fimMs = Date.parse(`${fim}T00:00:00Z`);
  if (!Number.isFinite(inicioMs) || !Number.isFinite(fimMs)) {
    return 0;
  }
  return Math.max(0, Math.round((fimMs - inicioMs) / msPorDia));
}
