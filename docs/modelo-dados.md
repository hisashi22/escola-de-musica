# Modelo de dados — Escola de Música

## 1. Convenções

- `id INTEGER PRIMARY KEY AUTOINCREMENT` em todas as tabelas.
- Datas: `TEXT` ISO-8601. Data civil `YYYY-MM-DD`; timestamp `YYYY-MM-DDTHH:mm:ssZ`.
- Booleanos: `INTEGER` com `CHECK (coluna IN (0,1))`.
- Dinheiro: `INTEGER` em **centavos**. Cotação USD→BRL: `INTEGER` em **micros** (6 casas decimais). Ex.: `5,6826` vira `5.682.600`.
- `criado_em TEXT NOT NULL DEFAULT (datetime('now'))`, `atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))`.
- Todas as FKs têm `ON DELETE` explícito.
- Exclusão de entidades com histórico é **lógica** (`ativo = 0`), não física; ver `docs/decisoes.md`.
- Validação de formato (CEP, e-mail, CPF inexistente etc.) fica no zod; o banco complementa com `CHECK` simples.

**Total: 13 tabelas** (10 do planejamento + `usuarios`, `instrumentos_estudo` e `lembretes_log`).

---

## 2. Tabelas

### `usuarios`
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| professor_id | INTEGER | FK → professores(id) `ON DELETE SET NULL` | preenche só para perfil `professor` |
| nome | TEXT | NOT NULL | |
| email | TEXT | NOT NULL, UNIQUE, COLLATE NOCASE | usado no login |
| senha_hash | TEXT | NOT NULL | bcrypt, nunca senha pura |
| perfil | TEXT | NOT NULL, CHECK IN ('admin','professor','recepcionista') | RBAC |
| ativo | INTEGER | NOT NULL DEFAULT 1 | exclusão lógica |
| criado_em / atualizado_em | TEXT | NOT NULL | |

### `alunos`
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| nome | TEXT | NOT NULL | |
| email | TEXT | UNIQUE (quando não nulo) | contato |
| telefone | TEXT | nullable | |
| cep | TEXT | NOT NULL | 8 dígitos validados no zod |
| logradouro | TEXT | NOT NULL | preenchido por ViaCEP ou manual |
| numero | TEXT | NOT NULL | não vem do ViaCEP |
| complemento | TEXT | nullable | ViaCEP pode preencher |
| bairro | TEXT | NOT NULL | |
| cidade | TEXT | NOT NULL | |
| uf | TEXT | NOT NULL, CHECK length=2 | |
| opt_in_lembrete | INTEGER | NOT NULL DEFAULT 0 | consentimento LGPD para mensagem |
| telegram_chat_id | TEXT | nullable | preenchido com consentimento |
| consentimento_em | TEXT | nullable | timestamp do opt-in |
| ativo | INTEGER | NOT NULL DEFAULT 1 | exclusão lógica |
| criado_em / atualizado_em | TEXT | NOT NULL | |

### `professores`
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| nome | TEXT | NOT NULL | |
| email | TEXT | UNIQUE (quando não nulo) | |
| telefone | TEXT | nullable | |
| especialidade | TEXT | NOT NULL | ex.: piano, violão, canto |
| ativo | INTEGER | NOT NULL DEFAULT 1 | |
| criado_em / atualizado_em | TEXT | NOT NULL | |

### `instrumentos` (bens físicos da escola)
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| nome | TEXT | NOT NULL | ex.: "Violão Yamaha F310" |
| categoria | TEXT | NOT NULL | ex.: cordas, teclas, sopro |
| numero_serie | TEXT | UNIQUE (quando não nulo) | |
| estado | TEXT | NOT NULL, CHECK IN ('otimo','bom','regular','danificado') | |
| disponivel | INTEGER | NOT NULL DEFAULT 1 | derivado de empréstimo aberto, mas persistido para consulta rápida |
| ativo | INTEGER | NOT NULL DEFAULT 1 | |
| criado_em / atualizado_em | TEXT | NOT NULL | |

### `instrumentos_estudo` (catálogo do que se estuda)
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| nome | TEXT | NOT NULL, UNIQUE | piano, violão, bateria, canto... |
| descricao | TEXT | nullable | |
| criado_em / atualizado_em | TEXT | NOT NULL | |

**Decisão:** o instrumento estudado fica na **matrícula** (`matriculas.instrumento_estudo_id`), não no instrumento físico. A turma pode ter apenas uma sugestão (`turmas.instrumento_estudo_sugerido_id`) para facilitar filtros/UX; a fonte da verdade do que o aluno estuda é a matrícula. Ver `docs/decisoes.md`.

### `turmas`
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| nome | TEXT | NOT NULL | |
| professor_id | INTEGER | FK → professores(id) `ON DELETE RESTRICT` | |
| instrumento_estudo_sugerido_id | INTEGER | FK → instrumentos_estudo(id) `ON DELETE SET NULL`, nullable | sugestão, não fonte da verdade |
| tipo | TEXT | NOT NULL, CHECK IN ('individual','grupo') | |
| dia_semana | INTEGER | NOT NULL, CHECK BETWEEN 1 AND 7 | 1=seg ... 7=dom |
| horario | TEXT | NOT NULL | `HH:MM` |
| capacidade | INTEGER | NOT NULL, CHECK > 0 | `CHECK (tipo='grupo' OR capacidade=1)` |
| ativa | INTEGER | NOT NULL DEFAULT 1 | |
| criado_em / atualizado_em | TEXT | NOT NULL | |

### `matriculas`
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| aluno_id | INTEGER | FK → alunos(id) `ON DELETE CASCADE` | |
| turma_id | INTEGER | FK → turmas(id) `ON DELETE CASCADE` | |
| instrumento_estudo_id | INTEGER | FK → instrumentos_estudo(id) `ON DELETE RESTRICT` | instrumento que o aluno estuda |
| data_matricula | TEXT | NOT NULL | |
| ativa | INTEGER | NOT NULL DEFAULT 1 | |
| criado_em / atualizado_em | TEXT | NOT NULL | |

Constraint: `UNIQUE (aluno_id, turma_id)` — unicidade de matrícula por aluno+turma.

### `aulas`
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| turma_id | INTEGER | FK → turmas(id) `ON DELETE CASCADE` | |
| data | TEXT | NOT NULL | `YYYY-MM-DD` |
| horario | TEXT | NOT NULL | `HH:MM` |
| status | TEXT | NOT NULL, CHECK IN ('agendada','realizada','reposicao','cancelada') | |
| criado_em / atualizado_em | TEXT | NOT NULL | |

Constraint: `UNIQUE (turma_id, data, horario)`.

### `mensalidades`
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| aluno_id | INTEGER | FK → alunos(id) `ON DELETE RESTRICT` | histórico financeiro |
| competencia | TEXT | NOT NULL | `YYYY-MM` |
| valor_cents | INTEGER | NOT NULL, CHECK > 0 | |
| vencimento | TEXT | NOT NULL | `YYYY-MM-DD` |
| status | TEXT | NOT NULL, CHECK IN ('aberta','paga','atrasada','cancelada') | cache derivado; ver decisão |
| cancelada_em | TEXT | nullable | |
| criado_em / atualizado_em | TEXT | NOT NULL | |

Constraint: `UNIQUE (aluno_id, competencia)`.

### `pagamentos`
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| mensalidade_id | INTEGER | FK → mensalidades(id) `ON DELETE CASCADE` | |
| valor_pago_cents | INTEGER | NOT NULL, CHECK > 0 | parcial permitido |
| data_pagamento | TEXT | NOT NULL | |
| metodo | TEXT | NOT NULL, CHECK IN ('pix','dinheiro','cartao','boleto','outro') | |
| observacao | TEXT | nullable | |
| criado_em | TEXT | NOT NULL | |

### `emprestimos`
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| instrumento_id | INTEGER | FK → instrumentos(id) `ON DELETE RESTRICT` | |
| aluno_id | INTEGER | FK → alunos(id) `ON DELETE RESTRICT` | |
| responsavel_usuario_id | INTEGER | FK → usuarios(id) `ON DELETE SET NULL`, nullable | quem registrou a saída |
| data_saida | TEXT | NOT NULL | |
| data_devolucao | TEXT | nullable | preenchido na devolução |
| observacao | TEXT | nullable | |
| criado_em | TEXT | NOT NULL | |

Constraint: `UNIQUE (instrumento_id) WHERE data_devolucao IS NULL` — só um empréstimo aberto por instrumento.

### `produtos` (revenda)
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| nome | TEXT | NOT NULL | |
| preco_usd_cents | INTEGER | nullable, CHECK >= 0 | preço de referência importado |
| cotacao_usd_brl_micros | INTEGER | nullable, CHECK > 0 | cotação **usada no cálculo** |
| cotacao_fonte | TEXT | nullable, CHECK IN ('frankfurter','manual') | |
| cotacao_data | TEXT | nullable | data da cotação |
| justificativa_ajuste | TEXT | nullable | obrigatória quando `manual` |
| margem_bps | INTEGER | NOT NULL DEFAULT 0 | basis points: 3000 = 30% |
| preco_brl_cents | INTEGER | nullable, CHECK >= 0 | calculado e persistido |
| estoque | INTEGER | NOT NULL DEFAULT 0, CHECK >= 0 | |
| ativo | INTEGER | NOT NULL DEFAULT 1 | |
| criado_em / atualizado_em | TEXT | NOT NULL | |

### `lembretes_log`
| Coluna | Tipo | Restrição | Observação |
| --- | --- | --- | --- |
| id | INTEGER | PK | |
| aula_id | INTEGER | FK → aulas(id) `ON DELETE CASCADE` | |
| aluno_id | INTEGER | FK → alunos(id) `ON DELETE RESTRICT` | |
| canal | TEXT | NOT NULL, CHECK IN ('telegram') | |
| status | TEXT | NOT NULL, CHECK IN ('enviado','falhou','dry_run','pulado') | |
| tentativas | INTEGER | NOT NULL DEFAULT 0 | |
| enviado_em | TEXT | nullable | |
| detalhes | TEXT | nullable | código de erro do provider; **sem chat_id/token/conteúdo** |
| criado_em | TEXT | NOT NULL | |

Constraint: `UNIQUE (aula_id, aluno_id)` — garante no máximo um disparo por aula/aluno. Tabela de log: API pública só de leitura (`lembrete:listar`); não há CRUD de usuário para ela, decisão registrada.

---

## 3. FKs resumidas

| Origem | Destino | ON DELETE |
| --- | --- | --- |
| usuarios.professor_id | professores.id | SET NULL |
| turmas.professor_id | professores.id | RESTRICT |
| turmas.instrumento_estudo_sugerido_id | instrumentos_estudo.id | SET NULL |
| matriculas.aluno_id | alunos.id | CASCADE |
| matriculas.turma_id | turmas.id | CASCADE |
| matriculas.instrumento_estudo_id | instrumentos_estudo.id | RESTRICT |
| aulas.turma_id | turmas.id | CASCADE |
| mensalidades.aluno_id | alunos.id | RESTRICT |
| pagamentos.mensalidade_id | mensalidades.id | CASCADE |
| emprestimos.instrumento_id | instrumentos.id | RESTRICT |
| emprestimos.aluno_id | alunos.id | RESTRICT |
| emprestimos.responsavel_usuario_id | usuarios.id | SET NULL |
| lembretes_log.aula_id | aulas.id | CASCADE |
| lembretes_log.aluno_id | alunos.id | RESTRICT |

---

## 4. Índices

| Índice | Tabela/colunas | Finalidade |
| --- | --- | --- |
| `idx_usuarios_email` | usuarios(email) | unicidade e login (UNIQUE) |
| `idx_alunos_nome` | alunos(nome) | busca por nome |
| `idx_alunos_cep` | alunos(cep) | consultas por região |
| `idx_turmas_professor` | turmas(professor_id) | escopo RBAC do professor |
| `idx_matriculas_aluno` | matriculas(aluno_id) | "turmas do aluno" |
| `idx_matriculas_turma` | matriculas(turma_id) | "alunos da turma" |
| `uq_matriculas_aluno_turma` | matriculas(aluno_id, turma_id) | unicidade de matrícula |
| `idx_aulas_turma_data` | aulas(turma_id, data) | agenda e lembrete |
| `uq_aulas_turma_data_horario` | aulas(turma_id, data, horario) | evitar duplicidade |
| `idx_mensalidades_aluno_vencimento` | mensalidades(aluno_id, vencimento) | atrasos/saldo |
| `uq_mensalidades_aluno_competencia` | mensalidades(aluno_id, competencia) | uma mensalidade por mês |
| `idx_pagamentos_mensalidade` | pagamentos(mensalidade_id) | soma de pagamentos |
| `idx_emprestimos_aluno` | emprestimos(aluno_id) | histórico do aluno |
| `uq_emprestimos_instrumento_aberto` | emprestimos(instrumento_id) WHERE data_devolucao IS NULL | disponibilidade |
| `idx_produtos_ativo` | produtos(ativo) | listagem da revenda |
| `uq_lembretes_aula_aluno` | lembretes_log(aula_id, aluno_id) | no máximo um lembrete |

---

## 5. Diagrama ER (Mermaid)

```mermaid
erDiagram
  PROFESSORES {
    INTEGER id PK
    TEXT nome
    TEXT especialidade
    INTEGER ativo
  }
  USUARIOS {
    INTEGER id PK
    INTEGER professor_id FK
    TEXT email UK
    TEXT senha_hash
    TEXT perfil
  }
  ALUNOS {
    INTEGER id PK
    TEXT nome
    TEXT cep
    INTEGER opt_in_lembrete
    TEXT telegram_chat_id
    INTEGER ativo
  }
  INSTRUMENTOS_ESTUDO {
    INTEGER id PK
    TEXT nome UK
  }
  INSTRUMENTOS {
    INTEGER id PK
    TEXT nome
    TEXT estado
    INTEGER disponivel
    INTEGER ativo
  }
  TURMAS {
    INTEGER id PK
    INTEGER professor_id FK
    INTEGER instrumento_estudo_sugerido_id FK
    TEXT tipo
    INTEGER dia_semana
    TEXT horario
    INTEGER capacidade
  }
  MATRICULAS {
    INTEGER id PK
    INTEGER aluno_id FK
    INTEGER turma_id FK
    INTEGER instrumento_estudo_id FK
    TEXT data_matricula
  }
  AULAS {
    INTEGER id PK
    INTEGER turma_id FK
    TEXT data
    TEXT horario
    TEXT status
  }
  MENSALIDADES {
    INTEGER id PK
    INTEGER aluno_id FK
    TEXT competencia
    INTEGER valor_cents
    TEXT vencimento
    TEXT status
  }
  PAGAMENTOS {
    INTEGER id PK
    INTEGER mensalidade_id FK
    INTEGER valor_pago_cents
    TEXT data_pagamento
  }
  EMPRESTIMOS {
    INTEGER id PK
    INTEGER instrumento_id FK
    INTEGER aluno_id FK
    TEXT data_saida
    TEXT data_devolucao
  }
  PRODUTOS {
    INTEGER id PK
    TEXT nome
    INTEGER preco_usd_cents
    INTEGER cotacao_usd_brl_micros
    TEXT cotacao_fonte
    INTEGER margem_bps
    INTEGER preco_brl_cents
  }
  LEMBRETES_LOG {
    INTEGER id PK
    INTEGER aula_id FK
    INTEGER aluno_id FK
    TEXT status
  }

  PROFESSORES ||--o{ USUARIOS : "usuario opcional"
  PROFESSORES ||--o{ TURMAS : leciona
  INSTRUMENTOS_ESTUDO ||--o{ TURMAS : "sugestao"
  INSTRUMENTOS_ESTUDO ||--o{ MATRICULAS : "estudado pelo aluno"
  ALUNOS ||--o{ MATRICULAS : matricula
  TURMAS ||--o{ MATRICULAS : possui
  TURMAS ||--o{ AULAS : agenda
  ALUNOS ||--o{ MENSALIDADES : paga
  MENSALIDADES ||--o{ PAGAMENTOS : recebe
  ALUNOS ||--o{ EMPRESTIMOS : responsavel
  INSTRUMENTOS ||--o{ EMPRESTIMOS : emprestado
  AULAS ||--o{ LEMBRETES_LOG : gera
  ALUNOS ||--o{ LEMBRETES_LOG : destinatario
```

---

## 6. Regras implementadas em services (não no banco puro)

1. **Mensalidade atrasada:** `vencimento < hoje` **e** `sum(pagamentos.valor_pago_cents) < valor_cents`. Saldo em aberto = `valor_cents - sum(...)`.
2. **Pagamento parcial:** permitido; o service recalcula `status` (aberta/parcial implícita → `aberta`, paga quando saldo zero, atrasada quando vencida com saldo). O campo `status` é cache; a fonte da verdade são valor, pagamentos e vencimento.
3. **Empréstimo:** só cria se `instrumentos.disponivel = 1` e não houver empréstimo aberto (índice único cobre concorrência). Devolução atualiza `data_devolucao` e `disponivel = 1` na mesma transação.
4. **Aula:** status controlado por service; `cancelada` não gera lembrete; `reposicao` gera normalmente se for amanhã.
5. **Matrícula:** `UNIQUE(aluno_id, turma_id)` + validação no service com mensagem amigável; capacidade da turma respeitada para `grupo`.
6. **Lembrete:** apenas aulas de amanhã, com aluno `opt_in_lembrete = 1` e `telegram_chat_id` preenchido; no máximo uma vez por `(aula_id, aluno_id)`.
