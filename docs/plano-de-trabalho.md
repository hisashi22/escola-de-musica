# Plano de trabalho — Escola de Música (frente Hisashi)

**Status:** etapas 0 a 6 concluídas e validadas. O marco final está registrado em `docs/verificacao-final.md`; restam apenas ações externas ao código (PR manual, inclusão do `willcotil` e confirmação dos defaults em aberto; os itens 17–19 já foram fechados nas decisões 50–52).

Este documento é a entrega da etapa 0. Ele define escopo, sequência de marcos, dependências entre as três frentes da equipe e o checklist de pronto. Os detalhes técnicos estão em `docs/arquitetura.md`, `docs/modelo-dados.md`, `docs/contratos-ipc.md`, `docs/seguranca.md`, `docs/api-integracoes.md` e `docs/decisoes.md`.

---

## 1. Objetivo e escopo

Entregar o núcleo técnico do sistema desktop: Electron + TypeScript, SQLite relacional, camada de acesso a dados, regras de negócio em classes, autenticação/autorização, comunicação IPC tipada e adaptadores para as quatro integrações obrigatórias.

**Escopo do Hisashi (nesta frente):**

- arquitetura, estrutura de pastas, script/build e configuração de ambiente;
- schema, migrations, repositórios e services (regras de negócio);
- auth, RBAC, validação zod, segredos e logs seguros;
- contratos IPC/tipos compartilhados para as outras frentes;
- adaptadores das APIs e agendador de lembretes no processo main;
- testes do núcleo e suporte técnico na integração.

**Fora do escopo imediato (não implementar sem pedido explícito):**

- telas, identidade visual e componentes de interface (Anna);
- fluxos funcionais finais de financeiro, empréstimos e integrações do ponto de vista de UX (Ana Júlia).

O que eu entrego para elas são **services + contratos IPC + DTOs**, não telas. Anna consome `window.api` conforme `docs/contratos-ipc.md`. Ana Júlia consome os services de mensalidade, empréstimo, cotação, CEP, tradução e lembretes pelos mesmos canais.

---

## 2. Premissas

1. Aplicação desktop Electron, com todo o código-fonte de lógica em `.ts`. Arquivos `.js` eventualmente vistos em `dist/` são **artefatos de build**, não lógica escrita à mão.
2. Banco SQLite local arcado por `better-sqlite3`, com `PRAGMA foreign_keys = ON`, WAL e prepared statements.
3. Valores monetários são inteiros em centavos; cotação USD/BRL é inteira em micros (6 casas). Nada de `float` para dinheiro.
4. Toda entrada do renderer é validada com zod também no processo main.
5. Nenhuma credencial é versionada. `.env.example` entra no git; `.env` fica no `.gitignore`.
6. As quatro integrações são isoladas atrás de adaptadores com interface comum; trocar provedor não altera services.
7. Commits incrementais em `feat/backend-arquitetura-hisashi`, com PR para `main` e revisão.

---

## 3. Etapas, dependências e marcos de commit

| Etapa | Nome | Entrega principal | Depende de | Commit marcador |
| --- | --- | --- | --- | --- |
| 0 | Planejamento | este documento + docs de arquitetura/dados/contratos/segurança/APIs/decisões + README | PDFs de referência | `docs: consolida planejamento e contratos da frente backend` |
| 1 | Fundação | Electron + TypeScript + Vite/tsc, config de ambiente, `window.api` tipado no preload, skeleton do main, scripts npm | Etapa 0 | `feat: fundamenta app Electron TypeScript com IPC tipado` |
| 2 | Schema | migrations versionadas, conexão, migrador, repositórios base, FKs/índices, seed do catálogo de instrumentos de estudo | Etapa 1 | `feat: cria schema SQLite versionado e repositórios base` |
| 3 | CRUD base | CRUD das entidades + regras de negócio (mensalidade/saldo, empréstimo, status de aula, unicidade de matrícula) | Etapa 2 | `feat: implementa CRUD e regras de negócio em services` |
| 4 | Auth e segurança | bcrypt, login/sessão por `webContents`, RBAC, validação zod nos controllers, máscara de logs, LGPD/consentimento | Etapas 1 e 3 | `feat: adiciona autenticacao RBAC e validacao de entradas` |
| 5 | Integrações | adaptadores ViaCEP/Frankfurter/MyMemory/Telegram + agendador de lembretes + dry-run | Etapas 2, 3 e 4 | `feat: integra CEP cambio traducao e lembretes por adaptadores` |
| 6 | Testes e fechamento | testes unitários/integração, caminhos de erro, build final, documentação de decisões, PR | Etapas 1–5 | `test: cobre regras de negocio seguranca e falhas de API` |

**Regra de validação em toda etapa:** ao final de cada marco executar, nesta ordem:

```powershell
npm run typecheck
npm test
npm run build
```

Nenhuma etapa é marcada como pronta se houver erro de TypeScript, teste falhando ou build quebrado. O relatório de cada etapa segue o formato: **feito / testado / pendente / próximo passo**.

---

## 4. Dependências entre frentes

| Item | Quem entrega | Quem consome | Momento |
| --- | --- | --- | --- |
| DTOs e schemas zod em `src/shared` | Hisashi | Anna e Ana Júlia | Etapa 1 (contratos já documentados na etapa 0) |
| `window.api` tipado e allowlist de canais | Hisashi | Anna | Etapa 1 |
| CRUD de alunos/professores/instrumentos/turmas | Hisashi (backend) | Anna (telas) | Etapa 3 |
| Services de mensalidade/pagamento/emprestimo | Hisashi (backend) | Ana Júlia (funcional + integração com telas da Anna) | Etapa 3 |
| Contrato dos 4 adaptadores | Hisashi | Ana Júlia (configuração e testes das APIs) | Etapa 5 |
| Agendador e log de lembretes | Hisashi | Ana Júlia (validação do fluxo e consentimento) | Etapa 5 |
| Revisão técnica e evidências de teste | Hisashi | todas | Etapa 6 |

**Ponto de atenção:** a frente da Ana Júlia é responsável pelas integrações externas do ponto de vista funcional; eu entrego a infraestrutura (adaptadores, config, retry, logs) e o contrato. Não assumo a implementação final dos módulos dela sem pedido.

---

## 5. Avaliação obrigatória: MCP e RAG

O enunciado pede que a arquitetura avalie explicitamente MCP e RAG.

### MCP (Model Context Protocol)

**Decisão: não adotar MCP no produto nesta fase.**

Justificativa: o sistema é uma aplicação desktop de gestão. As quatro integrações obrigatórias são chamadas HTTP determinísticas feitas pelo processo main por meio de adaptadores; não há um agente de IA dentro do produto que precise descobrir e invocar ferramentas externas em runtime. Adicionar um servidor MCP (por exemplo, o servidor de cotação que o Frankfurter disponibiliza) criaria uma camada extra de configuração e dependência sem propósito no fluxo do usuário da escola.

Ressalva registrada: usamos OpenCode como ferramenta de desenvolvimento, isso é ferramental da equipe e **não** parte da arquitetura do produto. Se no futuro a escola quiser um assistente que consulte cotação ou alunos por linguagem natural, um MCP server poderá ser avaliado — o adaptador de cotação já isola essa troca.

### RAG (Retrieval-Augmented Generation)

**Decisão: não adotar RAG nesta fase.**

Justificativa: não há modelo de linguagem gerando respostas a partir de documentos do domínio. A tradução é feita por MyMemory (que já é, ele próprio, uma memória de tradução com exemplares humanos) e os termos musicais são curtos e finitos. Não há corpus, embeddings, vector store nem necessidade de fundamentar respostas em documentos internos.

Ressalva registrada: se a escola quiser padronizar termos musicais (ex.: "andante", "staccato", "ré maior") com tradução consistente, a evolução natural é um **glossário local curado** consultado por chave antes de chamar a API — isso é lookup determinístico, não RAG. Só valeria RAG se passássemos a responder perguntas em linguagem natural sobre um corpo documental grande.

---

## 6. Checklist de pronto (global)

- [ ] Banco com no mínimo 6 tabelas ligadas por FKs reais (o plano prevê 13).
- [ ] CRUD completo para todas as entidades de domínio (logs são somente leitura, por decisão documentada).
- [ ] 4 integrações com finalidades distintas e tratamento de erro.
- [ ] Senha com hash, validação zod, RBAC aplicado no backend, dados sensíveis fora de logs.
- [ ] Regras de negócio em classes em `src/main/services`, não na UI.
- [ ] Toda lógica em TypeScript; sem `.js` escrito à mão.
- [ ] `npm run typecheck`, `npm test` e `npm run build` passando na última etapa.
- [ ] Testes dos caminhos de erro: CEP inválido/inexistente, API fora, payload inválido, senha fraca.
- [ ] `.env.example` versionado, `.env` ignorado, validação de config no startup.
- [ ] Commits em `feat/backend-arquitetura-hisashi`, PR aberto para `main` com revisão.
- [ ] `willcotil` adicionado como colaborador do repositório desde o início (passo documentado; execução sujeita a autorização e credenciais).

---

## 7. Riscos e mitigação

| Risco | Mitigação |
| --- | --- |
| `better-sqlite3` nativo não compila no Electron | versão 13 distribui prebuilds N-API (`win32-x64.node` etc.); validado na etapa 1 com teste de abertura em memória, sem rebuild/Python |
| Provedor externo muda formato da resposta | zod valida resposta no adapter; erro mapeado, banco intacto |
| Lembrete duplicado | `UNIQUE(aula_id, aluno_id)` em `lembretes_log` + checagem no service |
| Vazamento de chat_id/token em log | máscara centralizada; token nunca entra em mensagem de log |
| Exclusão acidental de histórico financeiro | exclusão lógica de alunos/professores/instrumentos e FKs `RESTRICT` onde há histórico |
| Divergência de contrato entre frentes | `src/shared` é a única fonte de tipos; PR revisado pelas três frentes |
