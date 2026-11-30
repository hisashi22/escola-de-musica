# Necessidades de contrato não atendidas (frente Ana Júlia)

**Status:** N-AJ1, N-AJ2 e N-AJ3 foram **aprovados por escrito pelo Hisashi** em 30/11/2026 (comentário `7281631284` na issue #8) e implementados no branch `feat/financeiro-integracoes-ana-julia-2`. As assinaturas abaixo passam a ser o contrato vigente. N-AJ4 segue em aberto.

Os canais existentes em `src/shared/canais.ts` e `docs/contratos-ipc.md` já cobrem todo o CRUD e as quatro integrações. Os pontos abaixo são operações funcionais que o desenho das regras identificou como ausentes.

---

## N-AJ1 — Cancelamento de mensalidade

**Por que falta:** `StatusMensalidade` já tem `cancelada`, mas `criarMensalidadeSchema`/`atualizarMensalidadeSchema` não aceitam `status` e não existe canal de cancelamento. Hoje não há caminho funcional para cancelar uma mensalidade.

**Operação aprovada (Ana Júlia em 30/11/2026 — D-AJ4; Hisashi na issue #8):**

```ts
mensalidade:cancelar({ id: number; justificativa: string }) // 3–500 caracteres
  → Resposta<MensalidadeDTO>
```

**Regras em vigor:**

- permissão específica `cancelar` no recurso `mensalidade`: `admin` e `recepcionista`;
- não apaga pagamentos já registrados;
- status `cancelada` é terminal para o cálculo de saldo/atraso;
- se houver pagamento e a escola quiser devolver valor, usar N-AJ2;
- registra `canceladaEm`, `canceladaPorUsuarioId` e `cancelamentoJustificativa` na mensalidade.

**Alternativa se o Hisashi preferir:** aceitar `status: 'cancelada'` no `atualizarMensalidadeSchema`, desde que a transição seja validada no service (nunca reabrir cancelada por atualização genérica). Decisão **D-AJ4, adotada**.

---

## N-AJ2 — Estorno/correção de pagamento

**Por que falta:** `valorPagoCents` exige inteiro positivo, então não é possível gravar pagamento negativo. A exclusão de pagamento é restrita a `admin` (decisão 51) e apagar o registro original não deixa rastro da correção.

**Operação aprovada (Ana Júlia em 30/11/2026 — D-AJ3; Hisashi na issue #8):**

```ts
pagamento:estornar({
  pagamentoId: number;
  valorCents: number;
  justificativa: string; // 3–500 caracteres
  metodo?: 'pix' | 'dinheiro' | 'cartao' | 'boleto' | 'outro'
}) → Resposta<EstornoDTO>
```

**Regras em vigor:**

- permissão específica `estornar` no recurso `pagamento`: **somente `admin`**;
- valor máximo = valor efetivamente pago menos estornos anteriores;
- nunca apaga o pagamento original; pagamento com estorno não pode ser excluído;
- recalcula o status da mensalidade na mesma transação;
- registra valor, data, usuário responsável, justificativa e método opcional na tabela `estornos`.

**Alternativa mais simples, porém mais fraca:** permitir `valorPagoCents < 0` com justificativa obrigatória. Isso muda schema e significa "pagamento negativo", o que é menos claro na auditoria. Decisão **D-AJ3, adotada** na forma de operação dedicada.

---

## N-AJ3 — Prazo e atraso de empréstimo no DTO (aprovado e implementado)

**Por que faltava:** o prazo de 7 dias e a condição de atraso estão em `docs/emprestimos/regras.md`, mas `EmprestimoDTO` não trazia `previsaoDevolucao` nem `atrasado`.

**Contrato aprovado:** acrescentar campos **calculados** ao DTO (sem novo canal, sem coluna nova):

```ts
previsaoDevolucao?: string; // YYYY-MM-DD = dataSaida + 7 dias corridos
atrasado?: boolean; // true somente se aberto e hoje > previsaoDevolucao
```

O `ServicoPrazoEmprestimo` (`src/main/services/emprestimos.ts`) decora `obter`, `listar`, `listarAbertos` e `criar`; nenhuma migration foi criada para esses campos. Decisões **D-AJ6** e **D-AJ7, adotadas**.

---

## N-AJ4 — Esclarecimento sobre `mensalidade:calcularSaldo`

**Não é canal novo.** `docs/contratos-ipc.md` afirma que o canal "soma pagamentos; recalcula status", mas o código apenas calcula e devolve. A persistência está em `recalcularStatus`, chamada pelos fluxos de pagamento/atualização.

**Pedido ao Hisashi:** alinhar a documentação ao comportamento atual **ou** decidir que `calcularSaldo` deve persistir. Posição adotada por esta frente: manter como leitura pura, para que uma consulta nunca altere dados.

---

## Fora do escopo desta frente

Os itens N1 a N5 de `docs/interface/contratos-necessarios.md` (`dashboard:resumo`, `integracao:status`, detalhes de aluno, rótulo "parcial", nomes em DTOs) pertencem à Anna. Não os reivindico aqui e não alterei a interface dela.
