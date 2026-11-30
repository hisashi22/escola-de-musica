# Regras funcionais — Empréstimos de instrumentos (frente Ana Júlia)

**Status:** regras adotadas em 30/11/2026 (D-AJ6 a D-AJ8). Implementação de referência: `src/main/services/operacao.ts` (`ServicoEmprestimos`), `src/main/repositorios/operacao.ts`, `src/main/db/migrations/001_init.sql`, `src/shared/schemas.ts` e `src/shared/canais.ts`.

Este documento complementa `docs/modelo-dados.md` e `docs/contratos-ipc.md`. Não inventa canal IPC: necessidades de contrato estão em `docs/integracoes/contratos-necessarios.md`.

---

## 1. Entidades e responsabilidade

| Campo | Significado funcional |
| --- | --- |
| `instrumentoId` | bem físico da escola que sai/entra |
| `alunoId` | **responsável pelo instrumento** enquanto o empréstimo está aberto |
| `responsavelUsuarioId` | usuário que registrou a saída (admin ou recepcionista); opcional |
| `dataSaida` | data em que o instrumento saiu |
| `dataDevolucao` | data em que voltou; vazio enquanto aberto |
| `observacao` | estado do bem, combinado, avarias etc. |

Aluno e instrumento precisam existir e estar ativos. O usuário registrador, quando informado, também precisa estar ativo.

---

## 2. Disponibilidade

Um empréstimo só é criado se, ao mesmo tempo:

1. o instrumento estiver `ativo = true`;
2. `instrumentos.disponivel = true`;
3. não existir empréstimo aberto para aquele instrumento.

A criação acontece em **uma transação**: `INSERT` em `emprestimos` + atualização de `disponivel = false`. O índice único parcial `uq_emprestimos_instrumento_aberto` é a última linha de defesa contra dois empréstimos simultâneos do mesmo bem. Falha de disponibilidade devolve `CONFLITO` com mensagem "Este instrumento já está emprestado.", não erro genérico.

`emprestimo:listarAbertos()` é a consulta oficial do que está fora da escola. `emprestimo:listar({ instrumentoId })` e `emprestimo:listar({ alunoId })` formam o histórico por bem e por pessoa.

---

## 3. Devolução

- Canal: `emprestimo:devolver({ id, dataDevolucao? })`.
- Se `dataDevolucao` não for informada, usa a data atual do service (relógio injetado nos testes).
- A devolução não pode ser anterior à saída: `VALIDATION_ERROR`.
- Tentar devolver um empréstimo já devolvido gera `CONFLITO`.
- A operação é transacional: grava `data_devolucao` e marca `disponivel = true` no mesmo commit.
- O instrumento volta a poder ser emprestado imediatamente após a devolução.
- O histórico permanece: a devolução **não exclui** o registro do empréstimo.

---

## 4. Prazo padrão

O modelo não tem coluna de prazo; a regra vive no service. Regra adotada para esta frente:

- **Prazo padrão:** 7 dias corridos contados da `dataSaida`.
- `previsaoDevolucao = dataSaida + 7 dias` (calculada, não persistida).
- O prazo é uma referência funcional; a escola pode combinar prazo diferente e registrar em `observacao`.
- O Hisashi aprovou os campos calculados `previsaoDevolucao` e `atrasado` no `EmprestimoDTO` sem nova coluna. O `ServicoPrazoEmprestimo` preenche os campos em `obter`, `listar`, `listarAbertos` e `criar`. A tela da Anna não foi alterada.

Decisão adotada **D-AJ6**.

---

## 5. Atraso na devolução

Regra adotada:

- Está em atraso quando `dataDevolucao` está vazia e `dataAtual > previsaoDevolucao`.
- **Não há multa automática nem bloqueio automático** de novos empréstimos: o sistema não tem base de valores nem regra legal para isso.
- O instrumento continua marcado como indisponível até a devolução real.
- Na devolução, o responsável deve registrar em `observacao` o motivo do atraso e o estado do bem.
- Reincidência é tratada administrativamente fora do sistema (conversa com aluno/responsável).

Decisão adotada **D-AJ7** e aprovada pelo Hisashi na issue #8: prazo de 7 dias, sem penalidade automática.

---

## 6. Exclusão de registro

O CRUD de `emprestimo` existe. O comportamento atual do service é: ao excluir um empréstimo ainda aberto, ele **libera o instrumento antes de apagar o registro**.

Sugestão funcional: exigir devolução prévia para excluir. Apagar um empréstimo aberto remove o vínculo com o responsável e deixa o bem sem rastro de quem o recebeu. A liberação silenciosa é prática para correção de lançamento errado, mas arriscada para auditoria. Decisão adotada **D-AJ8**.

---

## 7. Histórico e consultas

| Necessidade | Canal existente |
| --- | --- |
| O que está emprestado agora | `emprestimo:listarAbertos()` |
| Histórico de um instrumento | `emprestimo:listar({ instrumentoId })` |
| Histórico de um aluno | `emprestimo:listar({ alunoId })` |
| Registrar saída | `emprestimo:criar(...)` |
| Registrar volta | `emprestimo:devolver(...)` |
| Corrigir/excluir | `emprestimo:atualizar(...)` / `emprestimo:excluir(...)` |

---

## 8. Permissões

| Operação | admin | recepcionista | professor |
| --- | --- | --- | --- |
| Criar/devolver/listar empréstimos | sim | sim | somente leitura dos próprios alunos |
| Excluir empréstimo | sim | conforme matriz do Hisashi | não |

O filtro por escopo do professor é aplicado no backend (`docs/seguranca.md`); a interface só esconde botões.

---

## 9. Rastreabilidade

- Regras em classe: `ServicoEmprestimos`.
- Persistência: `RepositorioEmprestimos`.
- Integridade no banco: FK para instrumento/aluno/usuário e índice único parcial para empréstimo aberto.
- Decisões adotadas desta frente: `docs/decisoes-ana-julia.md`.
