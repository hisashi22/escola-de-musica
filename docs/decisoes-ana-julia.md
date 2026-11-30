# Decisões da frente Ana Júlia — adotadas

**Status:** a Ana Júlia confirmou **"pode seguir"** em 30/11/2026. Os defaults/sugestões abaixo estão adotados. Os itens operacionais D-AJ18 e D-AJ19 permanecem pendentes de execução.

Não repito aqui decisões já fechadas pelo Hisashi ou pela Anna; quando elas servem de default, cito a origem. Os documentos técnicos de referência são `docs/decisoes.md`, `docs/decisoes-abertas.md`, `docs/interface/decisoes.md` e `docs/seguranca.md`.

---

## 1. Financeiro

| ID | Decisão | Sugestão / default | Origem | Impacto se mudar | Status |
| --- | --- | --- | --- | --- | --- |
| D-AJ1 | Regra de atraso | vencida (**hoje não conta**) e saldo > 0; sem tolerância de dias | default do Hisashi (decisão 29) | tolerância exigiria config e campo extra | Adotado em 30/11/2026 |
| D-AJ2 | Pagamento acima do saldo | **rejeitar** com `VALIDATION_ERROR` (hoje é aceito e vira crédito invisível) | sugestão desta frente | aceitar exige regra de crédito explícita | Adotado em 30/11/2026 |
| D-AJ3 | Estorno/correção | criar operação dedicada com justificativa; nunca apagar pagamento original | sugestão; complementa decisão 51 | permitir valor negativo muda schema e auditoria | Adotado em 30/11/2026 |
| D-AJ4 | Cancelamento de mensalidade | canal `mensalidade:cancelar`; cancelada é terminal; pagamentos não são apagados | sugestão; ver N-AJ1 | alternativa é aceitar `status` no `atualizar`, com validação de transição | Adotado em 30/11/2026 |
| D-AJ5 | Reposição/cancelamento de aula | **sem efeito financeiro automático**; crédito só via estorno justificado | sugestão desta frente | estorno automático exigiria regra de valor e auditoria nova | Adotado em 30/11/2026 |
| D-AJ9 | Rótulo "parcial" | rótulo visual derivado de `pagoCents > 0 && saldoCents > 0`, sem novo enum | sugestão da Anna (N4) | novo enum muda contrato e telas | Adotado em 30/11/2026 |

## 2. Empréstimos

| ID | Decisão | Sugestão / default | Origem | Impacto se mudar | Status |
| --- | --- | --- | --- | --- | --- |
| D-AJ6 | Prazo padrão | **7 dias corridos** a partir da saída, calculado, sem coluna nova | sugestão desta frente | outro prazo é só mudar a regra; exibir na tela pede campo no DTO | Adotado em 30/11/2026 |
| D-AJ7 | Atraso na devolução | sinalizar, **sem multa e sem bloqueio automático**; instrumento segue indisponível até a volta | sugestão desta frente | multa/bloqueio exigem regra legal e novo campo | Adotado em 30/11/2026 |
| D-AJ8 | Excluir empréstimo aberto | exigir devolução antes de excluir (hoje o service libera o bem e apaga) | sugestão desta frente | manter atual facilita correção, mas perde rastro do responsável | Adotado em 30/11/2026 |

## 3. Produtos e integrações

| ID | Decisão | Sugestão / default | Origem | Impacto se mudar | Status |
| --- | --- | --- | --- | --- | --- |
| D-AJ10 | Margem padrão de revenda | `0 bps`, informada por produto | default do Hisashi (item 3 de `docs/decisoes-abertas.md`) | margem fixa viraria config `MARGEM_PADRAO_BPS` | Adotado em 30/11/2026 |
| D-AJ11 | Cotação manual | permitida, com justificativa de 3 a 500 caracteres e fonte `manual` | default do Hisashi (decisão 11) | proibir exigiria outra política de precificação | Adotado em 30/11/2026 |
| D-AJ12 | Provedor de mensagens | Telegram Bot, com `dry-run` em desenvolvimento | default do Hisashi (decisão 14) | trocar por Twilio muda só adaptador, custo e consentimento | Adotado em 30/11/2026 |
| D-AJ13 | Idiomas da tradução | `pt`, `en`, `es`; pares com origem diferente do destino | default do Hisashi | ampliar idiomas ajusta enum do zod | Adotado em 30/11/2026 |
| D-AJ14 | Limite da tradução | 450 caracteres por chamada, **sem divisão automática**; aviso obrigatório | comportamento atual do código | dividir frases muda adaptador e pode distorcer termos | Adotado em 30/11/2026 |
| D-AJ15 | Perfis/permissões | `admin`, `professor`, `recepcionista`, matriz em `docs/seguranca.md` | default do Hisashi | novo perfil exige revisar matriz e testes RBAC | Adotado em 30/11/2026 |
| D-AJ16 | Retenção de dados | ativo + 5 anos após última movimentação financeira; log de lembretes 2 anos | default do Hisashi; job implementado em 30/11/2026 | prazo menor/maior muda política e as constantes do job | Adotado em 30/11/2026 |

## 4. Operacionais / entrega

| ID | Ponto | Situação atual | Resultado |
| --- | --- | --- | --- |
| D-AJ17 | Identidade de autor dos commits | Definida pela Ana Júlia | `user.name = AnaaCarrilho`, `user.email = cl205076@g.unicamp.br` (configurada localmente no clone) |
| D-AJ18 | Repositório git | Git 2.56.1 instalado em `C:\Program Files\Git\cmd\git.exe` e credenciais disponíveis | clone em `escola-de-musica-git`, branch `feat/financeiro-integracoes-ana-julia`, 5 commits, push feito, PR #7 aberto para `main` |
| D-AJ19 | Colaborador `willcotil` | Já era colaborador do repositório com permissão `write` em 30/11/2026 | não foi preciso adicionar; a conta autenticada (`AnaaCarrilho`) tem permissão `write`, não `admin` |

---

## 5. Item de implementação obrigatório (não é decisão)

O cálculo de preço em BRL foi encapsulado em `ServicoPrecificacao` (`src/main/services/precificacao.ts`). A função solta `calcularPrecoBrlCents` foi removida e os testes passaram a usar a classe. A fórmula e o arredondamento não mudaram.

---

## 6. Resultado da confirmação

A Ana Júlia respondeu **"pode seguir"** em 30/11/2026. Todos os itens D-AJ1 a D-AJ16 estão adotados conforme o default/sugestão da tabela. D-AJ17, D-AJ18 e D-AJ19 estão resolvidos: identidade configurada, branch publicada com PR #7 e `willcotil` já presente como colaborador com permissão `write`.

---

## 7. Aprovação do Hisashi para contratos (issue #8)

Em 30/11/2026, comentário `7281631284` da issue #8, o Hisashi aprovou por escrito:

| ID | Definição aprovada | Perfis |
| --- | --- | --- |
| D-AJ20 | `mensalidade:cancelar` com justificativa obrigatória, registrando data, usuário e justificativa, sem apagar o registro | `admin` + `recepcionista` |
| D-AJ21 | `pagamento:estornar` com valor máximo = pago − estornos anteriores, justificativa obrigatória e vínculo com o pagamento original | somente `admin` |
| D-AJ22 | `previsaoDevolucao` e `atrasado` como campos calculados no DTO, sem coluna nova | — |

Ele também autorizou alterações nos contratos compartilhados, IPC, preload e migrations. A implementação ficou no branch `feat/financeiro-integracoes-ana-julia-2`, com migration `003_cancelamento_estorno`, novas ações `cancelar`/`estornar` no RBAC e testes com mocks. A tela da Anna não foi alterada. PR #9 integrado na `main` em 30/11/2026 (commit `4d0738c`), por decisão da Ana Júlia, sem revisão prévia do Hisashi.

---

## 8. Job de retenção (D-AJ16)

Implementado em 30/11/2026 no branch `feat/retencao-lgpd-ana-julia` como `ServicoRetencao` (`src/main/services/retencao.ts`), executado na inicialização e uma vez por dia no processo main. Não há canal IPC, novo schema compartilhado, preload ou migration.

- corte financeiro: `hoje − 5 anos`; alunos inativos cuja última movimentação (mensalidade, pagamento, estorno ou cadastro) é **anterior** ao corte têm nome/contatos/endereço substituídos e opt-in revogado; mensalidades, pagamentos e estornos permanecem como totalizadores sem identificação;
- corte de lembretes: `hoje − 2 anos`; linhas de `lembretes_log` anteriores ao corte são excluídas;
- a execução é transacional e idempotente; datas no limite exato não são removidas;
- testes em banco em memória, sem APIs externas.

---

## 9. Interface consumindo os contratos

Em 30/11/2026, com autorização da Ana Júlia para alterar a UI:

- `MensalidadesPage` trocou o botão genérico "Cancelar" (que chamava exclusão) pelo canal `mensalidade:cancelar`, com justificativa obrigatória, e passou a exibir data, justificativa e usuário da auditoria devolvidos no DTO;
- `PagamentosPage` ganhou ação de `pagamento:estornar` com valor, justificativa e método, preservando o pagamento original; o backend valida o limite;
- `EmprestimosPage` exibe `previsaoDevolucao` e `atrasado` vindos do service, sem calcular prazo na tela;
- `permissoesUi` espelha as ações aprovadas: `admin` + `recepcionista` cancelam, somente `admin` estorna.
