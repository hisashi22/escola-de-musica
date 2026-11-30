# Regras funcionais — Financeiro (frente Ana Júlia)

**Status:** regras adotadas em 30/11/2026 (D-AJ1 a D-AJ5 e D-AJ9). Implementação de referência: `src/main/services/financeiro.ts`, `src/main/repositorios/financeiro.ts`, `src/main/db/migrations/001_init.sql`, `src/shared/schemas.ts` e canais em `src/shared/canais.ts`.

Este documento complementa `docs/modelo-dados.md` e `docs/contratos-ipc.md`. Ele não cria canal IPC novo: quando uma operação falta, o pedido está em `docs/integracoes/contratos-necessarios.md`.

---

## 1. Fontes da verdade

| Dado | Fonte da verdade | Observação |
| --- | --- | --- |
| Valor da mensalidade | `mensalidades.valor_cents` | inteiro positivo, em centavos |
| Vencimento | `mensalidades.vencimento` | data civil `YYYY-MM-DD` |
| Valor pago | soma de `pagamentos.valor_pago_cents` | um ou vários pagamentos por mensalidade |
| Status | `mensalidades.status` | **cache derivado**; nunca é a fonte da verdade |

O status gravado é recalculado sempre que um pagamento é criado, alterado ou excluído, e quando a mensalidade é alterada. `calcularSaldo` apenas **calcula e devolve** o saldo; a persistência acontece em `recalcularStatus`. Essa distinção corrige o resumo de `docs/contratos-ipc.md`, que diz que `calcularSaldo` recalcula o status.

---

## 2. Dinheiro e arredondamento

- Todo valor monetário trafega e é gravado como **inteiro em centavos**. Não existe fração de centavo no domínio.
- Entradas inválidas (número negativo, zero, decimal, string com mais de duas casas) são barradas pelo zod antes de chegar ao service: `VALIDATION_ERROR`.
- Não há rateio automático entre mensalidades: cada pagamento pertence a exatamente uma mensalidade (`mensalidadeId`).
- A soma de pagamentos parciais é exata, sem arredondamento intermediário.
- `saldoCents = max(0, valorCents - pagoCents)`. O `max` evita saldo negativo quando há pagamento acima do devido.
- O único arredondamento do sistema financeiro é o da precificação em BRL, documentado em `docs/produtos/precificacao.md`; ele usa `Math.round` (metade para cima) e acontece uma única vez, no fim do cálculo.

---

## 3. Mensalidade e atraso

Uma mensalidade é considerada **atrasada** quando, simultaneamente:

1. `vencimento < dataAtual` — comparação de datas ISO; **vencer hoje não é atraso**;
2. `saldoCents > 0`;
3. `status !== 'cancelada'`.

Regras derivadas:

| Situação | Status gravado | `atrasada` | `diasAtraso` |
| --- | --- | --- | --- |
| Não vencida, com saldo | `aberta` | não | 0 |
| Não vencida, saldo zero | `paga` | não | 0 |
| Vencida, com saldo | `atrasada` | sim | dias corridos desde o vencimento |
| Vencida, saldo zero | `paga` | não | 0 |
| Cancelada | `cancelada` | não | 0 |

`cancelada` é **terminal** para o cálculo: nenhum recálculo a transforma em `aberta`, `paga` ou `atrasada`. Hoje o código preserva o status quando ele já está gravado como cancelado; a forma de registrar o cancelamento ainda precisa de contrato (ver item 6).

---

## 4. Pagamento parcial e quitação

- É permitido registrar quantos pagamentos parciais forem necessários para uma mesma mensalidade.
- Cada pagamento registra `valorPagoCents > 0`, `dataPagamento`, `metodo` (`pix`, `dinheiro`, `cartao`, `boleto`, `outro`) e `observacao` opcional.
- A quitação acontece quando `pagoCents >= valorCents`; o status passa a `paga` e o saldo em aberto vira zero.
- Não existe "status parcial" no enum do backend. Para a interface, **parcial** é apenas um rótulo visual derivado de `pagoCents > 0 && saldoCents > 0` — alinhado ao item N4 de `docs/interface/contratos-necessarios.md`. Não proponho novo valor de enum.

**Pagamento acima do saldo:** **rejeitado** com `VALIDATION_ERROR` quando `valorPagoCents > saldoCents`. A validação considera pagamentos anteriores e, numa atualização, o valor anterior do próprio lançamento. Decisão adotada **D-AJ2**; implementada em `ServicoPagamentos`.

---

## 5. Correção e estorno

- A exclusão de pagamento é permitida no contrato, mas a matriz RBAC restringe a operação a `admin` (decisão 51 do Hisashi). A recepcionista não apaga lançamento.
- `valorPagoCents` é obrigatoriamente positivo, então **hoje não é possível registrar um pagamento negativo** para estornar. A sugestão da decisão 51 ("novo pagamento de valor negativo") não é executável com o schema atual.
- Sugestão: criar uma operação de estorno com valor, motivo e registro de auditoria, sem apagar o pagamento original. Detalhes em `docs/integracoes/contratos-necessarios.md`. Decisão adotada **D-AJ3**.

---

## 6. Cancelamento de mensalidade

- O enum `StatusMensalidade` já contém `cancelada` e o service a preserva.
- O schema de criação/atualização **não aceita `status`** e não existe canal `mensalidade:cancelar`. Portanto, hoje não há forma funcional de cancelar uma mensalidade pelo sistema.
- Regra adotada:
  - cancelar não apaga pagamentos já registrados;
  - o saldo fica congelado e não entra em cobrança;
  - estorno, se necessário, segue o fluxo do item 5;
  - a mensalidade cancelada continua no histórico, inclusive para conferência.
- Necessidade de contrato descrita em `docs/integracoes/contratos-necessarios.md`. Decisão adotada **D-AJ4**.

---

## 7. Reposição e cancelamento de aula

Canal existente: `aula:alterarStatus`, com transições definidas pelo Hisashi (`agendada → realizada | reposição | cancelada`; `reposição → realizada | cancelada`; `realizada` e `cancelada` são terminais).

Efeito financeiro adotado:

| Evento | Efeito financeiro |
| --- | --- |
| Aula realizada | nenhum; já coberta pela mensalidade da competência |
| Aula em reposição | nenhuma cobrança extra; usa a mesma mensalidade |
| Aula cancelada | nenhum estorno automático; pagamento registrado permanece |

Se a escola quiser conceder crédito por cancelamento, isso deve ser feito explicitamente pelo fluxo de estorno com justificativa — nunca de forma implícita pelo service de aula. Decisão adotada **D-AJ5**.

---

## 8. Pendências e total a receber

- `mensalidade:listarAtrasadas({ ate? })` devolve `{ aluno, mensalidade, saldo }` para mensalidades vencidas até `ate` (ou hoje) com saldo > 0.
- `mensalidade:calcularSaldo({ mensalidadeId })` devolve valor, pago, saldo, `atrasada`, `diasAtraso` e status.
- `pagamento:listar({ mensalidadeId })` permite auditar a composição do pago.
- **Total a receber** = soma de `saldoCents` de todas as mensalidades não canceladas com saldo > 0, incluindo abertas e atrasadas.
- **Total atrasado** = soma de `saldoCents` das mensalidades com `atrasada = true`.
- O Dashboard da Anna compõe esses números com os canais atuais (decisão D7 dela); não inventamos `dashboard:resumo` aqui. Se a agregação precisar virar regra de backend, é pedido separado ao Hisashi.

---

## 9. CRUD e permissões

CRUD completo já existe para `mensalidade` e `pagamento` (`listar`, `obter`, `criar`, `atualizar`, `excluir`) e é consumido pelas telas da Anna sem alteração de interface.

| Operação | admin | recepcionista | professor |
| --- | --- | --- | --- |
| Mensalidades e pagamentos | sim | sim | não |
| Excluir pagamento | sim | não | não |
| Excluir mensalidade | sim | sim | não |

---

## 10. Rastreabilidade

- Regras em classes: `ServicoMensalidades`, `ServicoPagamentos`.
- Persistência: `RepositorioMensalidades`, `RepositorioPagamentos`.
- Esquema: migration `001_init.sql` (`UNIQUE(aluno_id, competencia)`, `CHECK(valor_cents > 0)`, `CHECK(valor_pago_cents > 0)`).
- Consentimento/segurança: `docs/seguranca.md`.
- Decisões adotadas desta frente: `docs/decisoes-ana-julia.md`.
