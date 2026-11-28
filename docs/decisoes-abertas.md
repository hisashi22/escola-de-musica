# Decisões em aberto (com sugestão)

Estes são os pontos que a equipe ainda precisa confirmar. Para cada um há um **default sugerido**. Se o Hisashi disser **"pode seguir"**, adotamos os defaults e registramos em `docs/decisoes.md` como decisão fechada.

| # | Decisão | Default sugerido | Impacto se mudar | Status |
| --- | --- | --- | --- | --- |
| 1 | Provedor de mensagens dos lembretes | **Telegram Bot** (`TELEGRAM_BOT_TOKEN` + `chat_id` por aluno), com `dry-run` em dev | Trocar por Twilio/WhatsApp muda só o adapter e a variável de ambiente; muda custo e forma de consentimento | Aguardando confirmação |
| 2 | Idiomas prioritários da tradução | **`pt`, `en`, `es`**, com pares `pt↔en` e `pt↔es` | Ampliar idiomas é só ajustar enum do zod e documentar limites | Aguardando confirmação |
| 3 | Margem padrão de revenda | **`margem_bps = 0`** (sem margem automática); usuário informa margem por produto | Se a escola quiser margem fixa, vira config `MARGEM_PADRAO_BPS` | Aguardando confirmação |
| 4 | Regra de atraso | **Vencida e saldo > 0**, considerando pagamentos parciais; status recalculado no service | Outra regra (ex.: tolerância de 3 dias) exige campo/config extra | Default adotado no plano; confirmar |
| 5 | Perfis de acesso | **`admin`, `professor`, `recepcionista`** com matriz em `docs/seguranca.md` | Novo perfil exige revisar matriz e testes de RBAC | Default adotado no plano; confirmar |
| 6 | Instrumento estudado | **FK na matrícula** (`instrumentos_estudo`), turma só sugere | Se passar para turma, aluno perde a distinção entre turmas com instrumentos diferentes | Default adotado no plano; confirmar |
| 7 | Exclusão de alunos/professores/instrumentos/produtos | **Lógica** (`ativo = 0`) para preservar histórico | Exclusão física exigiria revisar FKs `RESTRICT` e regras contábeis | Default adotado no plano; confirmar |
| 8 | Coleta de CPF/RG | **Não coletar** (minimização LGPD) | Se exigido pela escola, incluir criptografia/máscara e política de retenção específica | Default adotado no plano; confirmar |
| 9 | Retenção de dados pessoais | **Ativo + 5 anos após última movimentação** para financeiro; log de lembretes 2 anos | Prazo menor/maior muda job de anonimização (fora do escopo atual) | Sugestão; validar com a escola |
| 10 | Framework do renderer | **React + TypeScript** (Anna decide; contrato é `window.api`) | Outro framework não afeta o backend | Sugestão; Anna confirma |
| 11 | Cotação manual | **Permitida**, obrigando `justificativa` e gravando `cotacao_fonte='manual'` | Proibir ajuste manual exigiria outra política de precificação | Default adotado no plano; confirmar |
| 12 | Periodicidade do agendador | **A cada 10 minutos** no processo main, com `LEMBRETE_INTERVALO_MINUTOS` configurável | Intervalo maior reduz chamadas mas atrasa recuperação de falhas | Sugestão; ajustável por env |
| 13 | Repositório GitHub e colaborador | Branch `feat/backend-arquitetura-hisashi`, PR para `main`; **`willcotil` com permissão Write** desde o início | Sem remote definido não há PR; preciso da URL do repositório | Remote resolvido (`hisashi22/escola-de-musica`); colaborador o Hisashi fará depois |
| 14 | Identidade de autor dos commits | Usar o git global detectado: **`hisashi22 <kauaichikawa5221@gmail.com>`** | Outro e-mail muda a autoria exigida pela avaliação | Resolvido: usada nos commits `7916800`, `cbc25f7` e `829e733` |
| 15 | Transições de status da aula | **`agendada → realizada/reposição/cancelada`; `reposição → realizada/cancelada`; `realizada` e `cancelada` terminais** | Outra regra (ex.: reabrir cancelada) exige atualizar `TRANSICOES_AULA` e os testes | Default adotado na etapa 3; confirmar |
| 16 | Cancelamento de mensalidade | **Sem canal dedicado na etapa 3**; status `cancelada` preservado quando já gravado, nunca sobrescrito pelo cálculo de saldo | Se a escola cancelar mensalidades pela UI, adicionar `mensalidade:cancelar` ao contrato | Sugestão; validar com a Ana Júlia |
| 17 | Escopo do professor ao criar aluno | **Pode cadastrar sem turma**; edição posterior exige matrícula ativa em turma própria | Se a escola quiser que professor só indique aluno já cadastrado pela recepção, basta remover `criar` da matriz | **Confirmado em 28/11/2026** → decisão 50 |
| 18 | Exclusão de pagamentos pela recepcionista | **Não permite** (`excluir` negado para todos os perfis exceto admin) | Se o caixa precisar estornar, criar pagamento de valor negativo ou canal de estorno é mais seguro que apagar | **Confirmado em 28/11/2026** → decisão 51 |
| 19 | Contagem do `dry_run` no resumo | **Conta como `enviadas`**, com `dryRun: true` para distinguir | Se a escola quiser separar, basta somar `dryRun` ao DTO e ajustar o painel | **Confirmado em 28/11/2026** → decisão 52 |

## Itens que NÃO são bloqueantes para começar

Os itens 1–12 e 15–16 podem seguir com o default enquanto a equipe constrói as telas e os módulos financeiros. O contrato dos adaptadores permite trocar provedor depois sem retrabalho no service. Os itens 13 e 14, que impediam o primeiro commit, já foram resolvidos; os itens 17–19 foram confirmados em 28/11/2026 e fechados como decisões 50–52 em `docs/decisoes.md`.
