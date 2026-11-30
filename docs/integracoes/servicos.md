# Serviços e integrações externas (frente Ana Júlia)

**Status:** desenho funcional das quatro integrações obrigatórias. Implementação de referência: `src/main/integracoes/*`, `src/main/services/integracoes.ts`, `src/main/services/lembretes.ts`, `src/main/index.ts`, `src/shared/canais.ts`.

Este documento complementa `docs/api-integracoes.md` (infraestrutura escrita pelo Hisashi). Aqui o foco é **por que** cada API existe no fluxo da escola, o que acontece quando ela falha e como a frente Ana Júlia valida o resultado.

---

## 1. Padrão comum

Todas as integrações ficam atrás da interface `IntegracaoAdapter<TEntrada, TSaida>` (`src/main/integracoes/contratos.ts`). Os services recebem a interface, nunca a classe concreta. Trocar de provedor = novo adaptador + config; nenhuma regra de negócio muda.

Política aplicada pelo `ClienteHttp` (`src/main/integracoes/http.ts`):

| Item | Regra |
| --- | --- |
| Timeout | 5 s para CEP, cotação e tradução; 10 s para mensagens |
| Tentativas | até 3 no total, só em rede/5xx/429; backoff 200/400 ms; respeita `retry-after` (máx. 5 s) |
| Sem retry | 4xx (exceto 429), payload inválido, CEP inexistente, cota esgotada |
| Validação | resposta passa por zod no adaptador antes de virar dado do domínio |
| Log | método, URL sem query/token, status e duração; nunca corpo com dado pessoal |
| Transação | nenhuma chamada HTTP acontece dentro de transação do banco |

---

## 2. Matriz das quatro APIs

| # | Situação real | Provedor | Autenticação | Limites / custo | Fallback | Teste |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Preencher endereço no cadastro do aluno | ViaCEP | nenhuma | sem chave; abuso pode bloquear; cache 24 h; sem custo | manter campos já digitados e mostrar erro para preenchimento manual | `tests/integracoes.test.ts`, `tests/ipc-integracoes.test.ts`, `tests/interface-endereco.test.tsx` |
| 2 | Apoiar precificação de instrumento importado | Frankfurter | nenhuma | sem cota formal; taxa de referência publicada algumas vezes ao dia; cache 1 h; sem custo | não alterar produto; usuário informa cotação manual justificada | `tests/integracoes.test.ts`, `tests/services.test.ts`, `tests/ipc-integracoes.test.ts` |
| 3 | Traduzir termos musicais/instruções para intercâmbio | MyMemory | nenhuma no uso básico; `de` opcional aumenta cota | até 450 caracteres por chamada; cota anônima por IP; sem custo | mostrar aviso e não usar tradução duvidosa; texto original permanece | `tests/integracoes.test.ts`, `tests/ipc-integracoes.test.ts`, `tests/interface-traducao.test.tsx` |
| 4 | Lembrete 1 dia antes da aula agendada | Telegram Bot | `TELEGRAM_BOT_TOKEN` no ambiente + `chat_id` por aluno | ~1 msg/s por chat; 429 com `retry_after`; texto até 4096 caracteres; sem custo nos limites | registrar `falhou` e tentar de novo até o limite, sem duplicar; em dev, `dry_run` | `tests/integracoes.test.ts`, `tests/services.test.ts`, `tests/ipc-integracoes.test.ts` |

São quatro fontes, quatro finalidades distintas: dado cadastral, dado econômico, processamento de linguagem e notificação com consentimento.

---

## 3. Detalhes funcionais por integração

### 3.1 ViaCEP — `cep:consultar`

- Finalidade: preencher logradouro, complemento, bairro, cidade e UF no cadastro de aluno.
- O service valida 8 dígitos antes de chamar a API. CEP inválido não gera HTTP.
- `erro: true` ou `erro: "true"` é tratado como "CEP não encontrado" (`API_EXTERNA`), sem retry.
- Timeout, queda de rede e JSON inesperado viram `TIMEOUT`/`API_EXTERNA`; nada é gravado no banco.
- **Não sobrescreve campos preenchidos pelo usuário sem confirmação.** Quem decide a substituição é a tela da Anna (decisão D8 dela); o adaptador só devolve o endereço.
- Número nunca vem do ViaCEP.

### 3.2 Frankfurter — `cotacao:consultar` / `produto:aplicarCotacao`

- Finalidade: obter USD→BRL para calcular preço de revenda.
- Resposta esperada: data, base, quote e taxa numérica; a taxa é convertida para micros.
- Taxa ausente, string ou nula: `API_EXTERNA`, nenhuma gravação.
- `produto:aplicarCotacao` busca a cotação fora da transação e só persiste depois. Falha de API não corrompe o produto.
- Ajuste manual: `produto:recalcularPreco` com justificativa obrigatória. Ver `docs/produtos/precificacao.md`.

### 3.3 MyMemory — `traducao:traduzir`

- Finalidade: traduzir termos musicais e instruções curtas para alunos de intercâmbio.
- Idiomas: `pt`, `en`, `es`; origem diferente de destino é obrigatório.
- Limite atual: **450 caracteres por chamada**, sem divisão automática de frases. Texto maior é `VALIDATION_ERROR` antes da chamada.
- HTTP 200 com `quotaFinished` ou `MYMEMORY WARNING...` no texto é tratado como `LIMITE_API`, nunca como tradução válida.
- Todo retorno traz `aviso` obrigatório: tradução automática precisa de conferência com pessoa fluente antes de virar material oficial.
- O texto sai da aplicação: a UI avisa para não enviar dados de alunos (decisão D9 da Anna).

### 3.4 Telegram — `lembrete:processarAmanha`

- Finalidade: avisar o aluno no dia anterior à aula agendada.
- Elegibilidade: aula de amanhã com status `agendada` ou `reposicao`, matrícula ativa, aluno ativo com `optInLembrete`, `telegramChatId` e `consentimentoEm`.
- O bot não pode iniciar conversa: o aluno precisa ter enviado `/start`. Isso faz parte do consentimento.
- Envio no máximo uma vez por par `(aula_id, aluno_id)`: `UNIQUE` no log + status terminal `enviado`/`dry_run`. `falhou` pode ser retentado até `LEMBRETE_MAX_TENTATIVAS`, sempre atualizando a mesma linha.
- `dryRun` pode ser forçado por parâmetro no painel, sem mexer na variável de ambiente. Em dev, padrão é simulação.
- Sem token e sem dry-run: `CONFIGURACAO`, nunca envio silencioso.
- O resumo conta simulações como `enviadas`, com `dryRun: true` para distinguir (decisão 52 do Hisashi).

---

## 4. Canais consumidos

| Necessidade da frente Ana Júlia | Canal existente | Novo canal? |
| --- | --- | --- |
| Consultar CEP | `cep:consultar` | não |
| Consultar cotação | `cotacao:consultar` | não |
| Aplicar cotação ao produto | `produto:aplicarCotacao` | não |
| Ajustar cotação manualmente | `produto:recalcularPreco` | não |
| Traduzir | `traducao:traduzir` | não |
| Disparar/processar lembretes | `lembrete:processarAmanha` | não |
| Acompanhar envios | `lembrete:listar` | não |
| Cancelar mensalidade | — | **sim**, ver `contratos-necessarios.md` |
| Estornar pagamento | — | **sim**, ver `contratos-necessarios.md` |

O agendador roda no processo main (`src/main/index.ts`) com intervalo configurável; a UI apenas aciona `lembrete:processarAmanha` e exibe o resumo. Nenhum `setInterval` no renderer.

---

## 5. Divergências herdadas que não alterei

Estas inconsistências pertencem aos documentos do Hisashi e só devem ser corrigidas com alinhamento:

1. `docs/contratos-ipc.md` diz que `mensalidade:calcularSaldo` recalcula e persiste o status; o código apenas calcula e devolve.
2. A documentação fala em `taxa`/micros de forma genérica; o tipo compartilhado é `CotacaoDTO.taxaMicros`.
3. `docs/api-integracoes.md` cita 500 bytes e divisão de frases na tradução; o código limita 450 caracteres e não divide.
4. O texto do aviso de tradução no código difere ligeiramente do texto do contrato.
5. `docs/seguranca.md` descreve retenção/anonimização, mas ainda não há job automático de expurgo.

Nenhuma dessas divergências foi "corrigida" inventando comportamento novo; os documentos desta frente registram o que o código faz hoje.

---

## 6. Segurança aplicada

- Nenhuma credencial em código, log, tela, erro ou teste.
- `.env.example` versionado sem valores reais; `.env` fora do git.
- Consentimento explícito para mensagens e possibilidade de opt-out (limpeza de chat e consentimento).
- Contatos mascarados em logs; token redigido em URL.
- Falha de API nunca altera banco, duplica cobrança ou reenvia lembrete.
