# Variáveis de ambiente — integrações (frente Ana Júlia)

**Status:** inventário. Nenhum valor real aparece neste documento. O arquivo `.env.example` já existe na raiz e está versionado pelo Hisashi; `.env` é ignorado pelo git.

**Regra:** qualquer alteração em `.env.example` ou em `src/main/config/ambiente.ts` precisa ser alinhada com o Hisashi antes de ser feita. Esta frente apenas documenta o que cada variável significa e o que acontece se ela faltar.

---

## 1. Gerais

| Variável | Obrigatória | Finalidade | Ausência |
| --- | --- | --- | --- |
| `APP_DB_PATH` | sim | caminho do arquivo SQLite | startup falha com mensagem clara |
| `NODE_ENV` | não | ambiente de execução (`development`, `production`, `test`) | default `development` |
| `BCRYPT_ROUNDS` | não | custo do hash de senha | default `12` |
| `LOG_NIVEL` | não | nível de log do main | default `info` |

---

## 2. ViaCEP

| Variável | Obrigatória | Finalidade | Ausência |
| --- | --- | --- | --- |
| `VIACEP_BASE_URL` | não | URL base do serviço de CEP | usa o endereço público padrão |
| `VIACEP_TIMEOUT_MS` | não | limite de espera da consulta | default `5000` ms |

---

## 3. Cotação USD→BRL

| Variável | Obrigatória | Finalidade | Ausência |
| --- | --- | --- | --- |
| `COTACAO_BASE_URL` | não | URL base do Frankfurter | usa o endereço público padrão |
| `COTACAO_TIMEOUT_MS` | não | limite de espera da consulta | default `5000` ms |
| `COTACAO_CACHE_MINUTOS` | não | validade do cache em memória | default `60` min |

---

## 4. Tradução

| Variável | Obrigatória | Finalidade | Ausência |
| --- | --- | --- | --- |
| `TRADUCAO_BASE_URL` | não | URL base do MyMemory | usa o endereço público padrão |
| `TRADUCAO_TIMEOUT_MS` | não | limite de espera da consulta | default `5000` ms |
| `TRADUCAO_EMAIL_CONTATO` | não | e-mail opcional para aumentar a cota anônima | consulta anônima, cota menor |

`TRADUCAO_EMAIL_CONTATO`, quando preenchido, é enviado como parâmetro `de` ao provedor. É um dado de contato da escola, não segredo, mas não deve ser exibido em tela nem log.

---

## 5. Mensagens e lembretes

| Variável | Obrigatória | Finalidade | Ausência |
| --- | --- | --- | --- |
| `MENSAGEM_PROVIDER` | não | identifica o provedor de mensageria | default `telegram` |
| `TELEGRAM_BOT_TOKEN` | condicional | token do bot | obrigatório se `LEMBRETE_DRY_RUN` estiver desativado; sem ele, chamada retorna `CONFIGURACAO` |
| `TELEGRAM_BASE_URL` | não | URL base da API do Telegram | usa o endereço público padrão |
| `MENSAGEM_TIMEOUT_MS` | não | limite de espera do envio | default `10000` ms |
| `LEMBRETE_DRY_RUN` | não | simula envio sem chamar a API | default `true` |
| `LEMBRETE_INTERVALO_MINUTOS` | não | periodicidade do agendador no main | default `10` min |
| `LEMBRETE_MAX_TENTATIVAS` | não | tentativas antes de marcar falha definitiva | default `2` |

`TELEGRAM_BOT_TOKEN` é o único segredo desta frente. Nunca deve ser logado, devolvido ao renderer, incluído em `ErroApp.detalhes` ou usado em teste automatizado com valor real.

---

## 6. Variável interna do Electron

`ELECTRON_RENDERER_URL` é usada pelo `electron-vite` em desenvolvimento para apontar a janela para o servidor local. Ela é gerenciada pelo tooling e **não** precisa entrar no `.env.example` desta frente.

---

## 7. Checklist de configuração segura

- [ ] `.env.example` sem valores reais.
- [ ] `.env` listado no `.gitignore`.
- [ ] `APP_DB_PATH` preenchido antes de iniciar.
- [ ] `LEMBRETE_DRY_RUN=true` em desenvolvimento.
- [ ] Token do Telegram apenas no `.env` local, nunca em código, commit, log ou mensagem de erro.
- [ ] Mudanças nesta lista alinhadas com o Hisashi antes de editar `config/ambiente.ts`.
