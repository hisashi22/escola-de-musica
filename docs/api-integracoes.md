# Integrações e APIs — Escola de Música

## 1. Padrão de adaptador

Todas as integrações seguem a mesma interface em `src/main/integracoes/contratos.ts`:

```ts
interface IntegracaoAdapter<TEntrada, TSaida> {
  readonly nome: string;
  executar(entrada: TEntrada): Promise<TSaida>;
}
```

Interfaces especializadas (sem lógica, só tipagem):

```ts
interface ServicoCep extends IntegracaoAdapter<{ cep: string }, EnderecoDTO> {}
interface ServicoCotacao extends IntegracaoAdapter<{ moedaOrigem: 'USD'; moedaDestino: 'BRL' }, CotacaoDTO> {}
interface ServicoTraducao extends IntegracaoAdapter<TraduzirInput, TraducaoDTO> {}
interface ServicoMensageria extends IntegracaoAdapter<{ chatId: string; texto: string }, ResultadoEnvioDTO> {}
```

O service recebe a interface, não a classe concreta. Trocar ViaCEP por BrasilAPI, Frankfurter por outra fonte ou Telegram por Twilio = novo adapter + variável de config; nenhum service muda.

Política comum em `src/main/integracoes/http.ts`:

| Item | Regra |
| --- | --- |
| Timeout | 5 s (CEP, cotação, tradução); 10 s (mensagens) via `AbortController` |
| Retry | até 2 tentativas extras só em rede/5xx/429; backoff 200/400 ms; respeitar `retry_after` |
| Sem retry | 400, 404, payload inválido, `erro: true` do ViaCEP, limite diário da tradução |
| Validação | resposta passa por zod no adapter; formato inesperado → `API_EXTERNA` |
| Log | método, URL sem token/query sensível, status, duração; nunca corpo com dados pessoais |
| Transação | nenhuma chamada HTTP acontece dentro de transação do banco |

---

## 2. ViaCEP — endereço no cadastro

| Item | Definição |
| --- | --- |
| Finalidade real | preencher logradouro, complemento, bairro, cidade e UF ao cadastrar/editar aluno |
| Endpoint | `GET https://viacep.com.br/ws/{cep}/json/` |
| Autenticação | nenhuma |
| Limites | sem chave; consultas em massa podem bloquear o acesso. Cache local de 24 h evita repetição |
| Entrada | `{ cep: string }` — validado no zod para 8 dígitos antes da chamada |
| Saída | `EnderecoDTO` com `cep, logradouro, complemento?, bairro, cidade, uf` |
| Erros tratados | formato inválido (`VALIDATION_ERROR`, sem chamada HTTP), `400`, CEP inexistente (`erro: true` ou string `"true"`), timeout, queda de rede, JSON inesperado |
| Fallback | não inventar endereço: formulário continua editável e recebe `erro` para preenchimento manual |
| Config | `VIACEP_BASE_URL` opcional (default documentado); timeout fixo em `VIACEP_TIMEOUT_MS` |

Testes planejados:

1. `01001000` → endereço de São Paulo/SP preenchido.
2. `99999999` → `ErroApp` com código `API_EXTERNA` e mensagem "CEP não encontrado".
3. `"12a"` → `VALIDATION_ERROR` e `fetch` **não** chamado (mock).
4. `fetch` rejeitando/quedando → `TIMEOUT`/`API_EXTERNA` sem gravar no banco.
5. resposta `{ erro: "true" }` (string) tratada como inexistente.

---

## 3. Frankfurter — cotação USD→BRL

| Item | Definição |
| --- | --- |
| Finalidade real | apoiar o preço de venda de instrumentos importados, gravando a cotação efetivamente usada |
| Endpoint | `GET https://api.frankfurter.dev/v2/rate/usd/brl` |
| Formato confirmado | `{ "date": "YYYY-MM-DD", "base": "USD", "quote": "BRL", "rate": 5.6826 }` |
| Autenticação | nenhuma; API livre e open source |
| Limites | sem cota diária/mensal; há rate limit contra abuso. Cotação é de referência (publicada algumas vezes ao dia), não tempo real |
| Cache | 1 hora em memória; o cálculo persistido guarda `cotacao_data` e `cotacao_fonte` para auditoria |
| Erros tratados | `400`/`422`/`404`, timeout, rede fora, taxa ausente ou não numérica |
| Ajuste manual | `produto:recalcularPreco` aceita `novaCotacaoMicros` **somente com** `justificativa` não vazia; grava `cotacao_fonte='manual'` |
| Fallback | se a API falha e não há cotação anterior, retornar `API_EXTERNA`; usuário pode informar cotação manual justificada. Nunca inventar valor |

Cálculo: `preco_brl_cents = round(preco_usd_cents * cotacao_usd_brl_micros / 1_000_000 * (1 + margem_bps / 10_000))`, feito em inteiros com arredondamento explícito no service.

Testes planejados:

1. resposta válida → `CotacaoDTO` com `taxa` em micros e `fonte='frankfurter'`.
2. `rate` como string/nulo → `API_EXTERNA` (zod barra).
3. `fetch` rejeitando → erro mapeado, `produtos` inalterado.
4. ajuste manual sem justificativa → `VALIDATION_ERROR`.
5. ajuste manual com justificativa → `cotacao_fonte='manual'` e justificativa persistida.

---

## 4. MyMemory — tradução de termos musicais

| Item | Definição |
| --- | --- |
| Finalidade real | traduzir termos musicais/instruções para alunos de intercâmbio |
| Endpoint | `GET https://api.mymemory.translated.net/get?q={texto}&langpair={origem}|{destino}` |
| Autenticação | nenhuma para o uso básico; `de=<email>` opcional aumenta a cota |
| Limites | texto **máximo 500 bytes por requisição**; 5.000 caracteres/dia anônimo por IP; 50.000/dia informando e-mail válido |
| Idiomas default | `pt`, `en`, `es` (pares `pt\|en`, `en\|pt`, `pt\|es`, `es\|pt`) |
| Parâmetros | `q`, `langpair`, `mt=1` (tradução automática como fallback), `de` opcional |
| Resposta | `responseData.translatedText`, `responseStatus`, `quotaFinished`, `matches[]` com `quality` |
| Armadilhas | HTTP 200 pode conter aviso de cota em `translatedText` (`MYMEMORY WARNING...`) ou `quotaFinished: true` — ambos viram `LIMITE_API` |
| Aviso obrigatório | todo `TraducaoDTO` traz `aviso` sobre conferência humana |
| Fallback | mostrar texto original + aviso; não gravar tradução duvidosa e não travar o fluxo |
| Privacidade | o texto é enviado a terceiro; a UI avisa para não enviar dados sensíveis |

O service limita o texto a 450 bytes por chamada e divide frases longas em partes; se o total exceder a cota, retorna `LIMITE_API` com orientação.

Testes planejados:

1. `Hello` / `en|pt` → texto traduzido e `aviso` preenchido.
2. `quotaFinished: true` com HTTP 200 → `LIMITE_API`.
3. `translatedText` contendo `MYMEMORY WARNING` → `LIMITE_API`.
4. par de idiomas inválido → `VALIDATION_ERROR` antes da chamada.
5. rede fora/timeout → `API_EXTERNA`; nenhuma escrita no banco.

---

## 5. Telegram Bot — lembrete 1 dia antes

| Item | Definição |
| --- | --- |
| Finalidade real | avisar o aluno no dia anterior à aula agendada |
| Endpoint | `POST https://api.telegram.org/bot{TOKEN}/sendMessage` |
| Autenticação | `TELEGRAM_BOT_TOKEN` de variável de ambiente; `chat_id` por aluno |
| Corpo | `{ chat_id, text, disable_web_page_preview: true }` — texto simples, sem HTML/Markdown para evitar injeção |
| Limites | ~1 mensagem por segundo por chat; ~30 mensagens/segundo em broadcast; 429 com `retry_after`; texto até 4.096 caracteres |
| Restrição funcional | bot **não pode iniciar conversa**: o aluno precisa ter enviado `/start` ao bot. Isso faz parte do consentimento |
| Consentimento | `alunos.opt_in_lembrete = 1`, `telegram_chat_id` e `consentimento_em` preenchidos; sem isso, aluno é ignorado |
| Custo | mensagens normais sem custo dentro dos limites; alternativa WhatsApp/Twilio tem custo por mensagem |
| Modo dev | `LEMBRETE_DRY_RUN=true` → registra `status='dry_run'` e não chama a API |
| Log | `lembretes_log` com `status`, `tentativas`, `enviado_em` e código de erro do provider; sem token/chat_id/texto no log |
| Fallback | falha vira `status='falhou'`; o agendador pode tentar de novo até `LEMBRETE_MAX_TENTATIVAS`, atualizando a **mesma linha**. Status `enviado`/`dry_run` é terminal: nunca reenvia |

Agendador: executado no processo main (intervalo configurável, default a cada 10 minutos), consulta aulas de amanhã com status `agendada` ou `reposicao`. Não usa `setInterval` no renderer.

Testes planejados:

1. aula hoje/ontem → não processa.
2. aula de amanhã com opt-in → envia e grava `enviado`.
3. sem opt-in ou sem `chat_id` → `pulado`, nenhuma chamada HTTP.
4. segunda execução no mesmo dia → `pulado` (status terminal), nenhum reenvio.
5. provedor retornando 429 → respeita `retry_after`, grava `falhou` com tentativas incrementadas.
6. `dry-run` → nenhuma chamada HTTP e log `dry_run`.
7. token ausente no startup → aviso claro; em produção, chamada retorna `CONFIGURACAO`.

---

## 6. Matriz de decisão das quatro APIs

| # | Situação | Serviço | Finalidade no fluxo | Diferenciação |
| --- | --- | --- | --- | --- |
| 1 | Cadastro de aluno | ViaCEP | preencher endereço | consulta pública de dados cadastrais |
| 2 | Precificação de revenda | Frankfurter | cotação USD→BRL com auditoria | dados econômicos de referência |
| 3 | Atendimento a intercâmbio | MyMemory | traduzir termos/instruções | processamento de linguagem com limite diário |
| 4 | Agenda de aulas | Telegram | lembrete 1 dia antes | notificação push com consentimento |

São quatro fontes e finalidades distintas, atendendo ao requisito "4 situações de API diferentes com propósito real".

---

## 7. Configuração resumida (.env.example)

```dotenv
APP_DB_PATH=./dados/escola.db
NODE_ENV=development
BCRYPT_ROUNDS=12
LOG_NIVEL=info

VIACEP_BASE_URL=https://viacep.com.br/ws
VIACEP_TIMEOUT_MS=5000

COTACAO_BASE_URL=https://api.frankfurter.dev/v2
COTACAO_TIMEOUT_MS=5000
COTACAO_CACHE_MINUTOS=60

TRADUCAO_BASE_URL=https://api.mymemory.translated.net
TRADUCAO_TIMEOUT_MS=5000
TRADUCAO_EMAIL_CONTATO=

MENSAGEM_PROVIDER=telegram
TELEGRAM_BOT_TOKEN=
TELEGRAM_BASE_URL=https://api.telegram.org
MENSAGEM_TIMEOUT_MS=10000
LEMBRETE_DRY_RUN=true
LEMBRETE_INTERVALO_MINUTOS=10
LEMBRETE_MAX_TENTATIVAS=2
```
