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
| 13 | Repositório GitHub e colaborador | Branch `feat/backend-arquitetura-hisashi`, PR para `main`; **`willcotil` com permissão Write** desde o início | Sem remote definido não há PR; preciso da URL do repositório | **Bloqueante para commit/PR** |
| 14 | Identidade de autor dos commits | Usar o git global detectado: **`hisashi22 <kauaichikawa5221@gmail.com>`** | Outro e-mail muda a autoria exigida pela avaliação | **Bloqueante para commit** |

## Itens que NÃO são bloqueantes para começar

Os itens 1–12 podem seguir com o default enquanto eu construo fundação, schema e CRUD. O contrato dos adaptadores permite trocar provedor depois sem retrabalho no service. Somente os itens 13 e 14 impedem o primeiro commit/PR.
