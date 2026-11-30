# Necessidades de contrato não atendidas (frente Ana Júlia)

**Status:** levantamento para alinhamento com o Hisashi. **Nenhum canal aqui foi implementado e nenhum foi inventado no código.** As assinaturas abaixo são *propostas de discussão*, não contrato vigente.

Os canais existentes em `src/shared/canais.ts` e `docs/contratos-ipc.md` já cobrem todo o CRUD e as quatro integrações. Os pontos abaixo são operações funcionais que o desenho das regras identificou como ausentes.

---

## N-AJ1 — Cancelamento de mensalidade

**Por que falta:** `StatusMensalidade` já tem `cancelada`, mas `criarMensalidadeSchema`/`atualizarMensalidadeSchema` não aceitam `status` e não existe canal de cancelamento. Hoje não há caminho funcional para cancelar uma mensalidade.

**Operação proposta (confirmada pela Ana Júlia em 30/11/2026 — D-AJ4; aguardando o Hisashi):**

```ts
mensalidade:cancelar({ id: number; justificativa?: string })
  → Resposta<MensalidadeDTO>
```

**Regras funcionais esperadas:**

- só `admin`/`recepcionista`;
- não apaga pagamentos já registrados;
- status `cancelada` é terminal para o cálculo de saldo/atraso;
- se houver pagamento e a escola quiser devolver valor, usar N-AJ2;
- registrar justificativa e data do cancelamento.

**Alternativa se o Hisashi preferir:** aceitar `status: 'cancelada'` no `atualizarMensalidadeSchema`, desde que a transição seja validada no service (nunca reabrir cancelada por atualização genérica). Decisão **D-AJ4, adotada**.

---

## N-AJ2 — Estorno/correção de pagamento

**Por que falta:** `valorPagoCents` exige inteiro positivo, então não é possível gravar pagamento negativo. A exclusão de pagamento é restrita a `admin` (decisão 51) e apagar o registro original não deixa rastro da correção.

**Operação proposta (confirmada pela Ana Júlia em 30/11/2026 — D-AJ3; aguardando o Hisashi):**

```ts
pagamento:estornar({
  pagamentoId: number;
  valorCents: number;
  justificativa: string;
  metodo?: 'pix' | 'dinheiro' | 'cartao' | 'boleto' | 'outro'
}) → Resposta<{ estornoId: number; mensalidadeId: number }>
```

**Regras funcionais esperadas:**

- valor do estorno não pode exceder o valor pago no lançamento original;
- nunca apaga o pagamento original;
- recalcula o status da mensalidade na mesma transação;
- exige justificativa e a grava em log/auditoria;
- `recepcionista` pode registrar, `admin` pode auditar; se a política for diferente, o Hisashi define na matriz.

**Alternativa mais simples, porém mais fraca:** permitir `valorPagoCents < 0` com justificativa obrigatória. Isso muda schema e significa "pagamento negativo", o que é menos claro na auditoria. Decisão **D-AJ3, adotada** na forma de operação dedicada.

---

## N-AJ3 — Prazo e atraso de empréstimo no DTO (opcional, não bloqueante)

**Por que falta:** o prazo de 7 dias e a condição de atraso estão propostos em `docs/emprestimos/regras.md`, mas `EmprestimoDTO` não traz `previsaoDevolucao` nem `atrasado`. O service pode calcular a regra, mas a tela da Anna não tem como exibir sem receber o dado.

**Operação proposta:** acrescentar campos **calculados** ao DTO (sem novo canal):

```ts
previsaoDevolucao?: string; // YYYY-MM-DD, apenas para empréstimos abertos
atrasado?: boolean;
```

**Restrição:** é campo derivado; nenhuma coluna nova é obrigatória no banco. Se a Anna não precisar exibir, mantemos a regra só no cálculo interno. Decisões **D-AJ6** e **D-AJ7, adotadas**.

---

## N-AJ4 — Esclarecimento sobre `mensalidade:calcularSaldo`

**Não é canal novo.** `docs/contratos-ipc.md` afirma que o canal "soma pagamentos; recalcula status", mas o código apenas calcula e devolve. A persistência está em `recalcularStatus`, chamada pelos fluxos de pagamento/atualização.

**Pedido ao Hisashi:** alinhar a documentação ao comportamento atual **ou** decidir que `calcularSaldo` deve persistir. Posição adotada por esta frente: manter como leitura pura, para que uma consulta nunca altere dados.

---

## Fora do escopo desta frente

Os itens N1 a N5 de `docs/interface/contratos-necessarios.md` (`dashboard:resumo`, `integracao:status`, detalhes de aluno, rótulo "parcial", nomes em DTOs) pertencem à Anna. Não os reivindico aqui e não alterei a interface dela.
