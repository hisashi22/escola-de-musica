# Contratos necessários para a interface (frente Anna)

**Status:** levantamento. **Nenhum item desta lista foi implementado no renderer.**

O arquivo `docs/contratos-ipc.md` e `src/shared/tipos.ts` (Hisashi) **já cobrem todo o CRUD e as quatro integrações** que as telas precisam. Portanto, **não há canal novo obrigatório** para começar a interface.

Os pontos abaixo são *desejáveis* — a UI funciona sem eles, mas com experiência pior ou com composição feita no cliente. Se a Anna aprovar, eles devem ser solicitados ao Hisashi e documentados por ele em `docs/contratos-ipc.md` **antes** de qualquer consumo.

---

## N1 — Dashboard agregado (desejável, não bloqueante)

**O que a UI faz hoje:** `aluno.listar({ ativo: true })`, `mensalidade.listarAtrasadas({})`, `emprestimo.listarAbertos()`, `aula.listar({})` e `turma.listar({})` em paralelo.

**Problema:** cinco chamadas, cinco estados de erro e a filter de "hoje/amanhã" feita no renderer.

**Operação desejada (a ser definida pelo Hisashi, não inventada aqui):**

```ts
dashboard:resumo() → Resposta<{
  alunosAtivos: number;
  mensalidadesAtrasadas: number;
  instrumentosEmprestados: number;
  aulasHoje: number;
  aulasAmanha: number;
  proximasAulas: Array<{ aulaId; turmaNome; professorNome; data; horario; status }>;
}>
```

**Por que não é implementado agora:** o renderer é cliente, não dono da verdade; agregar contagens no cliente duplicaria regra de negócio e poderia divergir do backend.

---

## N2 — Status das integrações sem segredo (desejável, não bloqueante)

**O que a UI faz hoje:** tela Configurações/Sobre mostra apenas documentação e versão; nenhum status em tempo real.

**Operação desejada:**

```ts
integracao:status() → Resposta<Array<{
  nome: 'cep' | 'cotacao' | 'traducao' | 'mensagens';
  status: 'disponivel' | 'indisponivel' | 'nao_configurada';
  atualizadoEm?: string;
}>>
```

**Restrição:** nunca devolver token, URL com credencial, chat_id nem detalhe de erro bruto. Apenas enum + timestamp. O nome do provedor (Frankfurter, MyMemory etc.) pode aparecer como texto informativo.

---

## N3 — Vínculo aluno ↔ turmas/instrumentos de estudo no DTO de Aluno (desejável)

**O que a UI faz hoje:** `aluno.listar` traz dados civis; para mostrar "instrumentos que estuda" e "turmas matriculadas" no cadastro de aluno, a tela precisa consultar `matricula.listar({ alunoId })` + `turma.listar({})` + `instrumentoEstudo.listar({})` e montar a visão.

**Operação desejada:** que `AlunoDTO` (ou um `AlunoDetalheDTO`) traga as matrículas ativas já resolvidas, evitando três chamadas e inconsistência de "aluno sem turma" durante a edição.

**Alternativa aceita:** manter como está e carregar no formulário com `useApi` paralelo. Não bloqueia o início.

---

## N4 — Mensalidade "parcial" e conferência manual da cotação (esclarecimento, não canal novo)

**Situação:** `StatusMensalidade` já tem `paga`, `atrasada`, `aberta`, `cancelada`. O briefing da Anna pede badge `pago | parcial | atrasado`. O DTO `SaldoMensalidadeDTO` traz `valorCents`, `pagoCents`, `saldoCents`, `status` — então a UI consegue saber que há pagamento parcial **sem inventar regra** (basta `pagoCents > 0 && saldoCents > 0`), mas o *status* oficial continua sendo o do backend.

**Pedido à Ana Júlia/Hisashi:** confirmar se "parcial" deve ser apenas um **rótulo visual derivado de saldo** (minha sugestão) ou um novo valor de enum no backend. Enquanto não houver resposta, adoto o rótulo visual e deixo o status oficial intacto.

**Cotação:** `produto:recalcularPreco` já permite `novaCotacaoMicros` + `justificativa` e grava `cotacao_fonte='manual'`; `cotacao:consultar` já traz a taxa. A "conferência manual" da Ana Júlia será **visual** (mostrar a conta), sem gravar nada além do que o service decidir.

---

## N5 — Nomes legíveis nas telas de Aula/Lembrete (esclarecimento, não canal novo)

**Situação:** `AulaDTO` traz `turmaId`, mas não `turmaNome` nem `professorNome`. `RegistroLembreteDTO` traz ids de aula e aluno.

**Solução adotada sem canal novo:** a grade de aulas carrega `turma.listar({})` uma vez e faz join **apresentacional** por id (somente para exibição de texto). Nenhuma regra é aplicada. Se a equipe quiser evitar isso, o Hisashi pode enriquecer os DTOs — mas isso é decisão dele.

---

## Regras que a interface NÃO vai pedir (já existem ou não são daqui)

- Permissões: matriz em `docs/seguranca.md`, aplicada no backend; UI só esconde botões e reage a `NAO_AUTORIZADO`.
- Validação de CEP, senha, email, datas, enums: zod no main (`src/shared/schemas.ts`); cliente valida só formato para feedback imediato.
- Regra de atraso, saldo, capacidade, disponibilidade, transição de status de aula, margem e cotação: services do Hisashi / domínio da Ana Júlia.
- Envio de lembretes: agendador no main; UI apenas aciona `lembrete:processarAmanha` e exibe resumo.

---

## Checklist para alinhamento com o Hisashi / Ana Júlia

- [ ] N1 — `dashboard:resumo` vale a pena ou o Dashboard compõe com 5 chamadas? (sugestão: compor agora)
- [ ] N2 — `integracao:status` entra no contrato? (sugestão: depois, se a Ana Júlia quiser)
- [ ] N3 — `AlunoDetalheDTO` com matrículas resolvidas? (sugestão: manter consulta separada por enquanto)
- [ ] N4 — "parcial" é rótulo visual ou enum? (sugestão: rótulo visual)
- [ ] N5 — DTOs de aula/lembrete com nomes? (sugestão: join apresentacional por enquanto)
