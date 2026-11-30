# Precificação de produtos importados (frente Ana Júlia)

**Status:** regras consolidadas a partir da implementação atual. Código de referência: `src/main/services/operacao.ts` (`ServicoProdutos`), `src/main/integracoes/frankfurter.ts`, `src/main/db/migrations/001_init.sql`, `src/shared/schemas.ts`.

---

## 1. Finalidade

Calcular o preço de venda em reais de um instrumento importado a partir de:

- preço de referência em dólar (`precoUsdCents`);
- cotação USD→BRL efetivamente usada (`cotacaoUsdBrlMicros`, fonte e data);
- margem de revenda (`margemBps`).

A cotação usada fica gravada no produto para conferência posterior. O sistema **nunca inventa** cotação nem preço.

---

## 2. Convenções numéricas

| Grandeza | Unidade | Tipo |
| --- | --- | --- |
| Preço em dólar | centavos de USD | inteiro (`precoUsdCents`) |
| Cotação USD→BRL | micros (6 casas decimais) | inteiro (`cotacaoUsdBrlMicros`) |
| Margem | basis points (bps) | inteiro (`margemBps`) |
| Preço final | centavos de BRL | inteiro (`precoBrlCents`) |

Conversões:

- `5,6826 BRL/USD` → `5.682.600 micros`.
- `30% de margem` → `3000 bps`.
- Default de margem: `0 bps` (sem margem automática). Limite: `0..10000 bps`.

---

## 3. Fórmula e arredondamento

```
precoBrlCents = arredondar(
  precoUsdCents × cotacaoMicros × (10000 + margemBps)
  ─────────────────────────────────────────────────────
                  1_000_000 × 10_000
)
```

Implementação atual: `Math.round(...)`, ou seja, **arredondamento para o centavo mais próximo, com `.5` para cima**.

O arredondamento acontece **uma única vez**, no fim da conta. Não há arredondamento da cotação nem da margem antes da multiplicação final. Isso reproduz a decisão 31 do Hisashi e evita erro acumulado.

Exemplo: `precoUsdCents = 10000` (US$ 100,00), `cotacaoMicros = 5682600` (5,6826), `margemBps = 3000` (30%) resulta em `precoBrlCents = 73874` (R$ 738,74).

---

## 4. Cotação automática

- Provedor: **Frankfurter**, via `cotacao:consultar` e `produto:aplicarCotacao({ id })`.
- Consulta fora de transação: a API é chamada primeiro; só depois o produto é atualizado. Se a API falhar, nenhuma coluna muda.
- Ao gravar, o service registra `cotacao_fonte = 'frankfurter'` e `cotacao_data = data devolvida pela API`.
- Cache em memória de 1 hora (`COTACAO_CACHE_MINUTOS`); a data gravada é a da cotação consultada, não a do cache local.
- Sem `precoUsdCents`, o serviço devolve `VALIDATION_ERROR`: "Produto não possui preço em USD."
- Sem cotação anterior e com API indisponível, o fluxo devolve `API_EXTERNA`/`TIMEOUT`/`LIMITE_API`; o usuário pode informar manualmente.

---

## 5. Ajuste manual e auditoria

- Canal: `produto:recalcularPreco({ id, novaCotacaoMicros?, justificativa? })`.
- Informando `novaCotacaoMicros`, a `justificativa` é obrigatória (3 a 500 caracteres). Falta dela gera `VALIDATION_ERROR`.
- O ajuste manual grava `cotacao_fonte = 'manual'`, `cotacao_data = hoje` e `justificativa_ajuste`.
- Sem nova cotação, o service reutiliza a cotação já gravada e preserva a fonte original; nunca troca por `manual` sem justificativa.
- Campos de auditoria: `cotacao_usd_brl_micros`, `cotacao_fonte`, `cotacao_data`, `justificativa_ajuste`, `preco_brl_cents`.
- `cotacao:consultar` é somente leitura: não altera nenhum produto.

---

## 6. CRUD

`produto` tem CRUD completo (`listar`, `obter`, `criar`, `atualizar`, `excluir`). A exclusão é lógica (`ativo = false`) para preservar histórico de revenda. As operações de precificação são extensões do CRUD, não telas novas.

---

## 7. POO aplicada

A regra de cálculo foi encapsulada em `ServicoPrecificacao` (`src/main/services/precificacao.ts`). `ServicoProdutos` usa uma instância da classe em `salvarCotacao`; a função solta `calcularPrecoBrlCents` foi removida. A fórmula, o arredondamento e os testes foram preservados. Isso não muda contrato IPC nem interface.

---

## 8. Rastreabilidade

- Regras em classe: `ServicoProdutos` (+ ajuste de POO do item 7).
- Adaptador: `criarAdaptadorCotacao` em `src/main/integracoes/frankfurter.ts`.
- Decisões relacionadas: 12, 31, 44 e 45 em `docs/decisoes.md`; decisões desta frente em `docs/decisoes-ana-julia.md`.
