# Arquitetura — Escola de Música (frente Hisashi)

## 1. Estrutura de pastas prevista

Tree planejado (criado na etapa 1, não neste documento):

```text
escola-de-musica/
├─ docs/                         # documentação de arquitetura e decisões
├─ src/
│  ├─ shared/                    # tipos, DTOs, schemas zod e nomes de canais
│  │  ├─ canais.ts
│  │  ├─ schemas.ts
│  │  └─ tipos.ts
│  ├─ main/                      # processo main (Node/Electron)
│  │  ├─ index.ts                # bootstrap: config, DB, agendador, IPC, janela
│  │  ├─ app/
│  │  │  ├─ criarJanela.ts
│  │  │  └─ menu.ts
│  │  ├─ config/
│  │  │  └─ ambiente.ts          # leitura e validação do .env com zod
│  │  ├─ db/
│  │  │  ├─ conexao.ts           # better-sqlite3, PRAGMAs, prepared statements
│  │  │  ├─ migrador.ts          # migrations versionadas
│  │  │  └─ migrations/
│  │  │     ├─ 001_init.sql
│  │  │     └─ ...
│  │  ├─ repositorios/           # acesso a dados (classes), sem regra de negócio
│  │  ├─ services/               # regras de negócio (classes)
│  │  ├─ integracoes/
│  │  │  ├─ contratos.ts         # interfaces comuns dos adaptadores
│  │  │  ├─ http.ts              # fetch + AbortController + retry + validação
│  │  │  ├─ viacep/ViaCepAdapter.ts
│  │  │  ├─ cambio/FrankfurterAdapter.ts
│  │  │  ├─ traducao/MyMemoryAdapter.ts
│  │  │  └─ mensagens/TelegramAdapter.ts
│  │  ├─ ipc/
│  │  │  ├─ registrarHandlers.ts
│  │  │  └─ controllers/         # um controller por domínio; valida zod e chama service
│  │  ├─ seguranca/
│  │  │  ├─ senha.ts
│  │  │  ├─ permissoes.ts
│  │  │  ├─ sessao.ts
│  │  │  └─ logger.ts
│  │  └─ agendador/
│  │     └─ LembreteScheduler.ts
│  ├─ preload/
│  │  └─ index.ts                # contextBridge com allowlist explícita de canais
│  └─ renderer/                  #front da Anna (React é o default sugerido)
│     ├─ index.html
│     ├─ main.tsx
│     ├─ componentes/
│     └─ telas/
├─ tests/                        # Vitest: services, repos, adapters, IPC, segurança
├─ .env.example
├─ .gitignore
├─ electron.vite.config.ts
├─ tsconfig.json
└─ package.json
```

`src/shared` não importa `electron` nem `node:*` para poder ser usado pelos três processos sem acoplamento.

---

## 2. Processos e responsabilidades

| Processo | Responsabilidade | O que **não** faz |
| --- | --- | --- |
| **main** | dono do banco, das regras de negócio, das credenciais, do agendador e dos adapters | não renderiza UI nem confia em payload do renderer |
| **preload** | ponte mínima e tipada: expõe `window.api` com uma allowlist fixa de canais | não contém regra de negócio nem segredo |
| **renderer** | interface (Anna) e consumo de `window.api` | não acessa `fs`, `sqlite`, `fetch` com token nem variáveis de ambiente |

Configuração da janela:

```ts
new BrowserWindow({
  webPreferences: {
    preload: caminhoDoPreload,
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    webSecurity: true
  }
})
```

---

## 3. Fluxo IPC

1. Renderer chama, por exemplo, `window.api.aluno.criar(input)`.
2. Preload faz `ipcRenderer.invoke(CANAIS.ALUNO.CRIAR, input)`; o canal não é escolhido pelo renderer, vem da constante compartilhada.
3. Controller no main valida `input` com zod **antes** de qualquer acesso a dados (`.strict()` para rejeitar campos não declarados).
4. Controller obtém a sessão pelo `event.sender.id` e verifica permissão via `PermissoesService`.
5. Controller chama o service correspondente; service aplica regras de negócio e chama repositórios.
6. Repositório executa SQL com prepared statements e transações.
7. Resultado volta como `Resposta<T>` discriminada: `{ ok: true, dados }` ou `{ ok: false, erro }`. Exceções inesperadas são convertidas em `ErroApp` com código `INTERNO` e mensagem genérica, sem stack para o renderer.

Nada de `ipcRenderer.send` para operações que precisam de retorno; apenas `invoke`. Eventos push (se necessários no futuro) sairiam do main via `webContents.send` com canal também allowlistado.

### Diagrama de componentes

```mermaid
flowchart TB
  subgraph Renderer["Renderer (Chromium) - frente Anna"]
    UI["Telas e componentes"]
    WIN["window.api (tipado)"]
  end

  subgraph Preload["Preload (contextBridge)"]
    P["Allowlist de canais + ipcRenderer.invoke"]
  end

  subgraph Main["Processo main (Node/Electron)"]
    C["Controllers IPC + zod + RBAC"]
    S["Services - regras de negocio"]
    R["Repositorios - SQL parametrizado"]
    DB[("SQLite better-sqlite3")]
    A["Adapters de integracao"]
    AG["Agendador de lembretes"]
    SEG["Sessao / senha / config / logger"]
  end

  EXT["ViaCEP | Frankfurter | MyMemory | Telegram"]

  UI --> WIN --> P --> C
  C --> SEG
  C --> S
  S --> R --> DB
  S --> A --> EXT
  AG --> S
  SEG --> R
```

### Sequência: preenchimento de endereço por CEP

```mermaid
sequenceDiagram
  participant UI as Renderer
  participant PL as Preload
  participant CT as Controller (main)
  participant SV as ServicoAluno
  participant AD as ViaCepAdapter
  participant API as ViaCEP

  UI->>PL: cep:consultar({ cep })
  PL->>CT: ipcRenderer.invoke(canal, payload)
  CT->>CT: zod valida 8 digitos
  CT->>SV: consultarEndereco(cep)
  SV->>AD: buscar(cep)
  AD->>API: GET /ws/{cep}/json/
  API-->>AD: JSON (ou erro=true)
  AD-->>SV: EnderecoDTO ou ErroApp
  SV-->>CT: EnderecoDTO
  CT-->>PL: Resposta<EnderecoDTO>
  PL-->>UI: Resposta<EnderecoDTO>
```

### Sequência: lembrete de aula de amanhã

```mermaid
sequenceDiagram
  participant AG as LembreteScheduler (main)
  participant SV as ServicoLembrete
  participant RP as RepositorioAula
  participant AD as TelegramAdapter
  participant BD as SQLite

  AG->>SV: processarAmanha()
  SV->>RP: listarAulasDeAmanha()
  RP-->>SV: aulas + alunos com opt_in
  loop cada aula/aluno
    SV->>BD: verifica UNIQUE(aula_id, aluno_id) em lembretes_log
    alt status terminal (enviado/dry_run)
      SV->>BD: pula (sem envio)
    else elegivel ou falhou com tentativas restantes
      SV->>AD: enviar(chat_id, texto)
      AD-->>SV: enviado | falhou | dry_run
      SV->>BD: upsert em lembretes_log (tentativas++)
    end
  end
```

---

## 4. Camadas e regras de dependência

```text
controllers (IPC) -> services -> repositorios -> banco
                          |
                          +-> integracoes (adapters)
```

- **Controller:** traduz IPC, valida, autoriza, chama service. Não contém SQL nem regra de negócio.
- **Service:** classes com regras de negócio. Não conhece IPC. Recebe repositórios e adapters por injeção no construtor (facilita teste).
- **Repositório:** classes com SQL parametrizado. Não decide "o que é atraso" nem "pode emprestar"; só consulta e persiste.
- **Adapter:** converte uma API externa em tipo do domínio. Não escreve no banco diretamente.

Essa separação atende ao requisito de POO/modularização e permite testar regra de negócio sem Electron e sem rede.

---

## 5. Inicialização (bootstrap)

Ordem no `src/main/index.ts`:

1. carregar e validar `.env` (`ambiente.ts`); mensagem clara se faltar config obrigatória;
2. abrir banco, executar `PRAGMA foreign_keys=ON`, WAL, `busy_timeout`, aplicar migrations pendentes;
3. instanciar repositórios, adapters e services;
4. registrar handlers IPC (todos passando pela validação central);
5. iniciar `LembreteScheduler` (intervalo configurável; em dev, `dryRun=true`);
6. criar janela com as flags de segurança;
7. log de startup sem valores de segredo.

Falha de integração externa no startup **não** impede o app de abrir: ela é reportada no log e o serviço correspondente passa a responder `EXTERNAL_API_ERROR` quando chamado. Falha de config obrigatória (por exemplo, caminho do banco inválido) impede o startup com mensagem objetiva.
