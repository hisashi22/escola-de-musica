# Testes das integrações e regras (frente Ana Júlia)

**Objetivo:** validar as quatro APIs e as regras de financeiro/emprestimos/precificação **sem rede real, sem mensagem real e sem gasto de cota**.

Todos os testes usam `fetch` falso (`vi.fn`), adaptadores injetados e SQLite em memória. Credenciais são fictícias (`123:ABC`, `bot123:ABC`) ou simplesmente vazias para testar configuração ausente.

---

## 1. Como executar

No diretório raiz do projeto:

```powershell
npm run typecheck
npm test
npm run build
```

Para executar apenas um arquivo:

```powershell
npm test -- tests/integracoes.test.ts
npm test -- tests/ipc-integracoes.test.ts
npm test -- tests/services.test.ts
```

Arquivos mais relevantes para esta frente:

| Arquivo | O que cobre |
| --- | --- |
| `tests/integracoes.test.ts` | adaptadores ViaCEP, Frankfurter, MyMemory, Telegram e `ClienteHttp` |
| `tests/ipc-integracoes.test.ts` | canais `cep`, `cotacao`, `traducao`, `lembrete` via IPC, com sessão/RBAC |
| `tests/services.test.ts` | saldo/atraso, pagamentos, empréstimos, precificação, lembretes |
| `tests/interface-endereco.test.tsx` | preenchimento de endereço sem sobrescrever campos do usuário |
| `tests/interface-traducao.test.tsx` | exibição de idiomas e aviso de conferência |
| `tests/interface-financeiro.test.tsx` | badge "parcial" derivado de saldo, sem novo enum |
| `tests/seguranca.test.ts` | consentimento, permissões e mascaramento |

---

## 2. Matriz de cenários obrigatórios

### 2.1 ViaCEP

| Cenário | Entrada/estímulo | Resultado esperado |
| --- | --- | --- |
| Sucesso | CEP válido de 8 dígitos | `EnderecoDTO` com logradouro, bairro, cidade e UF |
| CEP inexistente | resposta `{ erro: true }` ou `{ erro: "true" }` | `API_EXTERNA`, sem retry, nada gravado |
| CEP inválido | `"12a"` | `VALIDATION_ERROR` e `fetch` **não** chamado |
| Timeout | `fetch` respeita `AbortController` | `TIMEOUT` |
| Queda de rede | `fetch` rejeita | `API_EXTERNA` |
| JSON inesperado | corpo sem campos obrigatórios | `API_EXTERNA` |
| Campos já preenchidos | usuário digitou antes da consulta | tela mantém o que foi digitado (decisão D8 da Anna) |

### 2.2 Cotação USD→BRL

| Cenário | Estímulo | Resultado esperado |
| --- | --- | --- |
| Sucesso | resposta válida com `rate` numérico | `CotacaoDTO.taxaMicros` e fonte `frankfurter` |
| Taxa inválida | `rate` como string, nulo ou ausente | `API_EXTERNA`, produto inalterado |
| Rede fora | `fetch` rejeita | erro mapeado, nenhuma coluna mudada |
| Ajuste manual sem justificativa | `novaCotacaoMicros` sem `justificativa` | `VALIDATION_ERROR` |
| Ajuste manual válido | cotação + justificativa | `cotacao_fonte='manual'` e justificativa gravada |
| Recálculo sem cotação | produto sem cotação e API fora | erro, sem inventar valor |
| Arredondamento | valores de teste com `.5` | `Math.round`, uma única vez no fim |

### 2.3 Tradução

| Cenário | Estímulo | Resultado esperado |
| --- | --- | --- |
| Sucesso | texto curto, `en|pt` | tradução + `aviso` preenchido |
| Origem = destino | `pt|pt` | `VALIDATION_ERROR` sem chamada HTTP |
| Texto longo | mais de 450 caracteres | `VALIDATION_ERROR` sem chamada HTTP |
| Cota esgotada no corpo | `quotaFinished: true` com HTTP 200 | `LIMITE_API` |
| Aviso de cota no texto | `MYMEMORY WARNING...` | `LIMITE_API` |
| Timeout/rede | `fetch` falha | `API_EXTERNA` |
| Resposta inesperada | JSON sem `responseData` | `API_EXTERNA` |

### 2.4 Mensagens/lembretes

| Cenário | Estímulo | Resultado esperado |
| --- | --- | --- |
| Aula hoje/ontem | data diferente de amanhã | não processa |
| Aula cancelada | status `cancelada` | não processa |
| Sem consentimento | `optInLembrete=false` ou sem `chat_id` | `pulado`, nenhuma chamada HTTP |
| Elegível | aula de amanhã + opt-in completo | envia e registra `enviado` |
| Segunda execução | mesmo par aula/aluno | `pulado`, nenhum reenvio |
| Provedor 429 | resposta com `retry_after` | respeita espera; se esgotar, `falhou` com tentativas |
| Dry-run | `dryRun: true` | nenhuma chamada HTTP, log `dry_run` |
| Token ausente | sem token e `dryRun: false` | `CONFIGURACAO` |
| Falha de API | 5xx, rede ou JSON inválido | `falhou` com código no log; sem duplicar linha |

### 2.5 Financeiro e empréstimos

| Cenário | Resultado esperado |
| --- | --- |
| Vencimento hoje com saldo | `aberta`, não atrasada |
| Vencimento passado com saldo | `atrasada` com `diasAtraso` |
| Vencimento passado sem saldo | `paga` |
| Vários pagamentos parciais | soma acumulada até quitação |
| Pagamento em mensalidade cancelada | `VALIDATION_ERROR` |
| Empréstimo de instrumento indisponível | `CONFLITO` |
| Segundo empréstimo aberto do mesmo bem | bloqueado pelo service e pelo índice único |
| Devolução antes da saída | `VALIDATION_ERROR` |
| Dupla devolução | `CONFLITO` |
| Devolução | instrumento volta a `disponivel=true` na mesma transação |

---

## 3. Regras para testes desta frente

1. **Nunca** apontar teste para API real, mesmo em modo dry-run — o mock é obrigatório.
2. **Nunca** usar token real em fixture; nenhum segredo em arquivo de teste.
3. Testes de falha devem verificar também o **estado do banco**: nada foi escrito, nenhum status mudou, nenhum lembrete duplicado.
4. Relógio e ambientação são injetados para que "amanhã" e "atraso" sejam determinísticos.
5. Se uma regra nova for adotada (ex.: rejeitar pagamento acima do saldo), o teste correspondente entra no mesmo commit da mudança.

---

## 4. Ambiente local

Se `npm ci` falhar ao compilar `better-sqlite3` (erro de `node-gyp`/Python), use `npm ci --ignore-scripts` para instalar as ferramentas TypeScript/Vitest. A suíte atual foi executada com essa instalação e passou; se algum teste que abre SQLite falhar por binding nativo, instale Python compatível com `node-gyp` e rode `npm rebuild better-sqlite3`. Isso é problema de ambiente, não de regra de negócio.
