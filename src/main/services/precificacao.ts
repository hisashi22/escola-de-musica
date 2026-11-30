/** Regra de precificação de produtos importados, isolada em classe de domínio. */
export class ServicoPrecificacao {
  /**
   * Converte USD cents + cotação em micros + margem em bps para BRL cents.
   * Arredonda uma única vez, no fim da conta (`.5` para cima).
   */
  calcular(precoUsdCents: number, cotacaoMicros: number, margemBps: number): number {
    return Math.round(
      (precoUsdCents * cotacaoMicros * (10_000 + margemBps)) / (1_000_000 * 10_000)
    );
  }
}
