# Escola de Música — sistema desktop

Sistema desktop para substituir a gestão em caderno de uma escola de música: alunos, professores, instrumentos físicos, instrumentos estudados, turmas/aulas, mensalidades/pagamentos, empréstimos, produtos para revenda, tradução, CEP e lembretes.

**Status atual:** etapas 0 a 6 concluídas e validadas. Evidência final em [`docs/verificacao-final.md`](docs/verificacao-final.md); próximos passos dependem da equipe (PR, `willcotil` e confirmações restantes em `docs/decisoes-abertas.md`; itens 17–19 já fechados nas decisões 50–52). Ver também [`docs/plano-de-trabalho.md`](docs/plano-de-trabalho.md).

## Documentação

| Documento | Conteúdo |
| --- | --- |
| `docs/plano-de-trabalho.md` | etapas, dependências entre frentes, avaliação MCP/RAG, checklist |
| `docs/arquitetura.md` | pastas, Electron main/preload/renderer, fluxo IPC, diagramas Mermaid |
| `docs/modelo-dados.md` | 13 tabelas, FKs, índices, decisão instrumento estudado × físico, ER |
| `docs/contratos-ipc.md` | canais, payloads, DTOs, formato `window.api` |
| `docs/seguranca.md` | ameaças, hash, RBAC, segredos, LGPD |
| `docs/api-integracoes.md` | ViaCEP, Frankfurter, MyMemory, Telegram: limites, fallback, testes |
| `docs/decisoes.md` | justificativas das decisões não óbvias |
| `docs/decisoes-abertas.md` | pontos aguardando confirmação e defaults sugeridos |
| `docs/verificacao-final.md` | comandos executados, cobertura de erros e pendências externas |
| `docs/interface/prototipo.md` | fluxos, navegação e lista de telas da frente Anna |
| `docs/interface/componentes.md` | inventário de componentes e props |
| `docs/interface/contratos-necessarios.md` | operações desejáveis ainda não presentes no contrato |
| `docs/interface/decisoes.md` | decisões de UI/UX e justificativas |
| `docs/interface/entrega.md` | resumo da entrega da interface, checks e pendências |

---

## Pré-requisitos (previstos para a etapa 1)

- Node.js 20 LTS ou superior e npm.
- Git.
- `better-sqlite3` 13 usa prebuilds N-API; não é necessário Python nem compilação C++ na instalação.
- Opcional: GitHub CLI (`gh`) para colaboradores/PR pela linha de comando. **Não está instalado nesta máquina** neste momento.

---

## Instalação e configuração

```powershell
npm install
Copy-Item .env.example .env
# editar .env com seus valores locais
```

O arquivo `.env.example` será versionado com todas as variáveis; `.env` ficará no `.gitignore`. O app valida a configuração no startup e avisa qual variável falta, sem imprimir valores.

Variáveis principais:

| Variável | Uso |
| --- | --- |
| `APP_DB_PATH` | caminho do arquivo SQLite |
| `BCRYPT_ROUNDS` | custo do hash de senha (default 12) |
| `VIACEP_BASE_URL`, `VIACEP_TIMEOUT_MS` | consulta de endereço |
| `COTACAO_BASE_URL`, `COTACAO_TIMEOUT_MS`, `COTACAO_CACHE_MINUTOS` | cotação USD→BRL |
| `TRADUCAO_BASE_URL`, `TRADUCAO_TIMEOUT_MS`, `TRADUCAO_EMAIL_CONTATO` | tradução |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BASE_URL`, `MENSAGEM_TIMEOUT_MS` | lembretes |
| `LEMBRETE_DRY_RUN`, `LEMBRETE_INTERVALO_MINUTOS`, `LEMBRETE_MAX_TENTATIVAS` | agendador |

Em desenvolvimento, manter `LEMBRETE_DRY_RUN=true` para não enviar mensagens reais.

---

## Comandos (scripts disponíveis desde a etapa 1)

```powershell
npm run dev              # inicia Electron em modo desenvolvimento
npm run typecheck        # tsc --noEmit, sem gerar JS de lógica manual
npm test                 # Vitest: fundação, banco, services, adapters e segurança
npm run verificar:banco  # só o teste de conexão SQLite
npm run build            # build de produção com electron-vite
npm run dist:win         # instalador Windows via electron-builder
```

Ao final de **cada etapa** do plano, executar `typecheck`, `test` e `build`. Nenhum marco é considerado pronto com erro de TypeScript, teste ou build pendente.

`better-sqlite3` 13 distribui prebuilds N-API (por exemplo `prebuilds/win32-x64.node`), então **não há etapa de rebuild nativo**. Isso foi validado na etapa 1 pelo teste `tests/banco.test.ts`.

---

## Git, branches e PR

- Branch de trabalho desta frente: `feat/backend-arquitetura-hisashi`.
- PR de `feat/backend-arquitetura-hisashi` para `main`, com revisão antes do merge.
- Cada etapa do plano gera um commit próprio (fundação → schema → CRUD base → auth/segurança → integrações → testes).
- Identidade dos commits: confirmar com o Hisashi antes do primeiro commit (`git config user.name` / `user.email`).

Comando para adicionar `willcotil` como colaborador (somente com autorização e credenciais):

```powershell
# Depois de instalar/autenticar o GitHub CLI:
gh api -X PUT repos/<OWNER>/<REPO>/collaborators/willcotil -f permission=push
```

Alternativa sem `gh`: no GitHub, abrir **Settings → Collaborators → Add people**, digitar `willcotil`, permissão **Write** e enviar o convite. Fazer isso no início do projeto, não só na entrega.

---

## Contratos para as outras frentes

- **Anna:** usar somente `window.api` descrito em `docs/contratos-ipc.md`. Tipos em `src/shared`.
- **Ana Júlia:** services de mensalidade, empréstimo e integrações já expostos pelos canais do contrato; configuração e testes das APIs em `docs/api-integracoes.md`.

A frente do Hisashi entrega backend e contratos; não implementa telas nem os módulos finais da Ana Júlia sem solicitação explícita.
