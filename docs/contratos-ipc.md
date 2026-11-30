# Contratos IPC — Escola de Música

Este arquivo é a fonte de verdade dos canais entre renderer (Anna), services (Hisashi) e módulos da Ana Júlia. Os tipos aqui descritos serão implementados em `src/shared/tipos.ts`, os schemas zod em `src/shared/schemas.ts` e as constantes de canal em `src/shared/canais.ts`.

**Regra:** o renderer nunca constrói string de canal. Ele chama `window.api.<dominio>.<acao>()`, e o preload usa a constante compartilhada.

---

## 1. Formato universal de resposta

```ts
type CodigoErro =
  | 'VALIDATION_ERROR'
  | 'NAO_AUTENTICADO'
  | 'NAO_AUTORIZADO'
  | 'NAO_ENCONTRADO'
  | 'CONFLITO'
  | 'API_EXTERNA'
  | 'TIMEOUT'
  | 'LIMITE_API'
  | 'CONFIGURACAO'
  | 'INTERNO';

interface ErroApp {
  codigo: CodigoErro;
  mensagem: string;
  detalhes?: Record<string, unknown>; // nunca conter segredo nem dado pessoal integral
}

type Resposta<T> =
  | { ok: true; dados: T }
  | { ok: false; erro: ErroApp };
```

Handlers IPC não lançam exceção para o renderer: capturam, mapeiam para `ErroApp` e devolvem `Resposta<T>`. Erros internos retornam mensagem genérica; o detalhe fica apenas no log do main.

---

## 2. Padrão de CRUD

Para cada entidade `X` existem cinco canais:

| Sufixo | Canal | Entrada | Saída |
| --- | --- | --- | --- |
| listar | `x:listar` | `FiltroX?` | `Resposta<XDTO[]>` |
| obter | `x:obter` | `number` (id) | `Resposta<XDTO>` |
| criar | `x:criar` | `CriarXInput` | `Resposta<XDTO>` |
| atualizar | `x:atualizar` | `AtualizarXInput` (inclui `id`) | `Resposta<XDTO>` |
| excluir | `x:excluir` | `number` (id) | `Resposta<{ id: number }>` |

```ts
interface CrudApi<Leitura, Criar, Atualizar> {
  listar(filtro?: Partial<Leitura>): Promise<Resposta<Leitura[]>>;
  obter(id: number): Promise<Resposta<Leitura>>;
  criar(input: Criar): Promise<Resposta<Leitura>>;
  atualizar(input: Atualizar & { id: number }): Promise<Resposta<Leitura>>;
  excluir(id: number): Promise<Resposta<{ id: number }>>;
}
```

`AtualizarXInput` é `Partial<CriarXInput>` com pelo menos um campo presente (validação zod `.refine`). `excluir` é exclusão lógica quando a entidade tem `ativo`; caso contrário, `CONFLITO` se houver dependências.

Domínios com CRUD: `aluno`, `professor`, `instrumento`, `instrumentoEstudo`, `turma`, `matricula`, `aula`, `mensalidade`, `pagamento`, `emprestimo`, `produto`, `usuario`.

Exemplos de nomes concretos: `aluno:criar`, `instrumentoEstudo:listar`, `mensalidade:atualizar`, `produto:excluir`.

---

## 3. Catálogo de DTOs compartilhados

| DTO | Campos principais |
| --- | --- |
| `AlunoDTO` | `id, nome, email?, telefone?, cep, logradouro, numero, complemento?, bairro, cidade, uf, optInLembrete, telegramChatId?, consentimentoEm?, ativo, criadoEm, atualizadoEm` |
| `ProfessorDTO` | `id, nome, email?, telefone?, especialidade, ativo, criadoEm, atualizadoEm` |
| `InstrumentoDTO` | `id, nome, categoria, numeroSerie?, estado, disponivel, ativo, criadoEm, atualizadoEm` |
| `InstrumentoEstudoDTO` | `id, nome, descricao?, criadoEm, atualizadoEm` |
| `TurmaDTO` | `id, nome, professorId, instrumentoEstudoSugeridoId?, tipo, diaSemana, horario, capacidade, ativa, criadoEm, atualizadoEm` |
| `MatriculaDTO` | `id, alunoId, turmaId, instrumentoEstudoId, dataMatricula, ativa, criadoEm, atualizadoEm` |
| `AulaDTO` | `id, turmaId, data, horario, status, criadoEm, atualizadoEm` |
| `MensalidadeDTO` | `id, alunoId, competencia, valorCents, vencimento, status, canceladaEm?, criadoEm, atualizadoEm` |
| `PagamentoDTO` | `id, mensalidadeId, valorPagoCents, dataPagamento, metodo, observacao?, criadoEm` |
| `EmprestimoDTO` | `id, instrumentoId, alunoId, responsavelUsuarioId?, dataSaida, dataDevolucao?, observacao?, criadoEm` |
| `ProdutoDTO` | `id, nome, precoUsdCents?, cotacaoUsdBrlMicros?, cotacaoFonte?, cotacaoData?, justificativaAjuste?, margemBps, precoBrlCents?, estoque, ativo, criadoEm, atualizadoEm` |
| `UsuarioDTO` | `id, professorId?, nome, email, perfil, ativo, criadoEm` (**sem `senha_hash`**) |
| `EnderecoDTO` | `cep, logradouro, complemento?, bairro, cidade, uf` |
| `CotacaoDTO` | `moedaOrigem, moedaDestino, taxa, data, fonte` (`taxa` em micros quando persistida) |
| `TraducaoDTO` | `textoOriginal, textoTraduzido, idiomaOrigem, idiomaDestino, provedor, confianca?, aviso` |
| `SaldoMensalidadeDTO` | `mensalidadeId, valorCents, pagoCents, saldoCents, atrasada, diasAtraso, status` |
| `ResumoLembretesDTO` | `processadas, enviadas, falhas, puladas, dryRun` |

`CriarXInput` = DTO sem `id`, `criadoEm`, `atualizadoEm` e sem campos derivados. `AtualizarXInput` = parcial correspondente.

---

## 4. Canais de autenticação e sessão

| Canal | Entrada | Saída | Observação |
| --- | --- | --- | --- |
| `auth:login` | `{ email: string; senha: string }` | `Resposta<UsuarioDTO>` | sessão vinculada ao `webContents.id` no main; sem token no renderer |
| `auth:logout` | nenhuma | `Resposta<{ sucesso: true }>` | remove sessão do mapa em memória |
| `auth:sessao` | nenhuma | `Resposta<UsuarioDTO \| null>` | usado na hidratação da UI |

Política de senha no schema zod: mínimo 12 caracteres, pelo menos uma letra e um dígito, e não estar na lista local de senhas fracas. Código de erro: `VALIDATION_ERROR` com detalhes dos campos. No login a senha só precisa ser não vazia — e-mail inexistente, senha errada e conta inativa devolvem a mesma mensagem `NAO_AUTENTICADO`.

A sessão fica no processo main, indexada por `webContents.id`; o renderer não recebe token. Após 5 falhas de credencial em 15 minutos no mesmo remetente, novos logins retornam `NAO_AUTORIZADO`. Todos os outros canais exigem sessão válida e perfil autorizado antes de chamar o service.

---

## 5. Canais de negócio específicos

| Canal | Entrada | Saída | Regra |
| --- | --- | --- | --- |
| `mensalidade:calcularSaldo` | `{ mensalidadeId: number }` | `Resposta<SaldoMensalidadeDTO>` | leitura pura: soma pagamentos menos estornos; não persiste status |
| `mensalidade:listarAtrasadas` | `{ ate?: string }` (ISO date) | `Resposta<Array<{ aluno: AlunoDTO; mensalidade: MensalidadeDTO; saldo: SaldoMensalidadeDTO }>>` | vencida e saldo > 0 |
| `mensalidade:cancelar` | `{ id: number; justificativa: string }` | `Resposta<MensalidadeDTO>` | grava data/hora, usuário e justificativa; `cancelada` é terminal; `admin` + `recepcionista` |
| `pagamento:estornar` | `{ pagamentoId: number; valorCents: number; justificativa: string; metodo?: MetodoPagamento }` | `Resposta<EstornoDTO>` | máximo = pago − estornos anteriores; recalcula status na transação; somente `admin` |
| `emprestimo:devolver` | `{ id: number; dataDevolucao?: string }` | `Resposta<EmprestimoDTO>` | transação: data + disponibilidade |
| `emprestimo:listarAbertos` | nenhuma | `Resposta<EmprestimoDTO[]>` | `data_devolucao IS NULL` |
| `aula:alterarStatus` | `{ id: number; status: 'agendada' \| 'realizada' \| 'reposicao' \| 'cancelada' }` | `Resposta<AulaDTO>` | cancelada não gera lembrete |
| `produto:recalcularPreco` | `{ id: number; novaCotacaoMicros?: number; justificativa?: string }` | `Resposta<ProdutoDTO>` | se `novaCotacaoMicros` informado, exigir `justificativa` e marcar `cotacao_fonte='manual'` |
| `produto:aplicarCotacao` | `{ id: number }` | `Resposta<ProdutoDTO>` | consulta Frankfurter fora de transação; grava fonte/data; falha de API não altera o produto |

---

## 6. Canais das integrações

| Canal | Entrada | Saída | Consumidor |
| --- | --- | --- | --- |
| `cep:consultar` | `{ cep: string }` (8 dígitos, máscara opcional) | `Resposta<EnderecoDTO>` | cadastro de aluno (Anna) / Ana Júlia |
| `cotacao:consultar` | `{ moedaOrigem: 'USD'; moedaDestino: 'BRL' }` | `Resposta<CotacaoDTO>` | revenda (Ana Júlia) |
| `traducao:traduzir` | `{ texto: string; idiomaOrigem: 'pt'\|'en'\|'es'; idiomaDestino: 'pt'\|'en'\|'es' }` | `Resposta<TraducaoDTO>` | intercâmbio (Ana Júlia) |
| `lembrete:processarAmanha` | `{ dryRun?: boolean }` | `Resposta<ResumoLembretesDTO>` | painel administrativo; também chamado pelo agendador internamente |
| `lembrete:listar` | `{ aulaId?: number }` | `Resposta<Array<{ id, aulaId, alunoId, canal, status, tentativas, enviadoEm }>>` | acompanhamento dos envios |

`TraducaoDTO.aviso` é sempre preenchido: *"Tradução automática; confira com um falante nativo antes de usar em instrução oficial."*

`cep:consultar` não grava nada no banco; o renderer preenche o formulário e o service de aluno valida novamente ao criar/atualizar. Esses canais são assíncronos no main e usam `responderAsync`: o `Resposta<T>` só resolve depois da chamada HTTP, com os mesmos códigos `API_EXTERNA`, `TIMEOUT`, `LIMITE_API` e `CONFIGURACAO`. `lembrete:processarAmanha` ignora aulas de hoje e canceladas, exige consentimento e envia no máximo uma vez por par aula/aluno; `dry_run` conta como `enviadas`, distinguido por `dryRun: true`.

---

## 7. Formato do `window.api` no preload

```ts
interface ApiRenderer {
  readonly auth: {
    login(input: { email: string; senha: string }): Promise<Resposta<UsuarioDTO>>;
    logout(): Promise<Resposta<{ sucesso: true }>>;
    sessao(): Promise<Resposta<UsuarioDTO | null>>;
  };
  readonly aluno: CrudApi<AlunoDTO, CriarAlunoInput, AtualizarAlunoInput>;
  readonly professor: CrudApi<ProfessorDTO, CriarProfessorInput, AtualizarProfessorInput>;
  readonly instrumento: CrudApi<InstrumentoDTO, CriarInstrumentoInput, AtualizarInstrumentoInput>;
  readonly instrumentoEstudo: CrudApi<InstrumentoEstudoDTO, CriarInstrumentoEstudoInput, AtualizarInstrumentoEstudoInput>;
  readonly turma: CrudApi<TurmaDTO, CriarTurmaInput, AtualizarTurmaInput>;
  readonly matricula: CrudApi<MatriculaDTO, CriarMatriculaInput, AtualizarMatriculaInput>;
  readonly aula: CrudApi<AulaDTO, CriarAulaInput, AtualizarAulaInput> & {
    alterarStatus(input: { id: number; status: StatusAula }): Promise<Resposta<AulaDTO>>;
  };
  readonly mensalidade: CrudApi<MensalidadeDTO, CriarMensalidadeInput, AtualizarMensalidadeInput> & {
    calcularSaldo(input: { mensalidadeId: number }): Promise<Resposta<SaldoMensalidadeDTO>>;
    listarAtrasadas(input: { ate?: string }): Promise<Resposta<ListaAtrasadosDTO[]>>;
    cancelar(input: CancelarMensalidadeInput): Promise<Resposta<MensalidadeDTO>>;
  };
  readonly pagamento: CrudApi<PagamentoDTO, CriarPagamentoInput, AtualizarPagamentoInput> & {
    estornar(input: EstornarPagamentoInput): Promise<Resposta<EstornoDTO>>;
  };
  readonly emprestimo: CrudApi<EmprestimoDTO, CriarEmprestimoInput, AtualizarEmprestimoInput> & {
    devolver(input: { id: number; dataDevolucao?: string }): Promise<Resposta<EmprestimoDTO>>;
    listarAbertos(): Promise<Resposta<EmprestimoDTO[]>>;
  };
  readonly produto: CrudApi<ProdutoDTO, CriarProdutoInput, AtualizarProdutoInput> & {
    recalcularPreco(input: RecalcularPrecoInput): Promise<Resposta<ProdutoDTO>>;
    aplicarCotacao(input: { id: number }): Promise<Resposta<ProdutoDTO>>;
  };
  readonly usuario: CrudApi<UsuarioDTO, CriarUsuarioInput, AtualizarUsuarioInput>;
  readonly cep: { consultar(input: { cep: string }): Promise<Resposta<EnderecoDTO>> };
  readonly cotacao: { consultar(input: ConsultarCotacaoInput): Promise<Resposta<CotacaoDTO>> };
  readonly traducao: { traduzir(input: TraduzirInput): Promise<Resposta<TraducaoDTO>> };
  readonly lembrete: {
    processarAmanha(input: { dryRun?: boolean }): Promise<Resposta<ResumoLembretesDTO>>;
    listar(input: { aulaId?: number }): Promise<Resposta<RegistroLembreteDTO[]>>;
  };
}

declare global {
  interface Window {
    readonly api: ApiRenderer;
  }
}
```

O preload expõe somente essas chaves via `contextBridge.exposeInMainWorld('api', ...)`. Qualquer canal fora da allowlist é ignorado/bloqueado no main pelo registrarHandlers.

---

## 8. Validação e erro

- Todo payload passa por `schema.parse(input)` no controller (zod `.strict()`).
- Erro de validação → `VALIDATION_ERROR` com `detalhes` contendo os caminhos dos campos.
- IDs inexistentes → `NAO_ENCONTRADO`.
- Violação de unique (matrícula duplicada, competência duplicada) → `CONFLITO`.
- Sem sessão → `NAO_AUTENTICADO`; perfil sem permissão → `NAO_AUTORIZADO`.
- Falha de API externa → `API_EXTERNA`, `TIMEOUT` ou `LIMITE_API` conforme o caso; nunca transforma em erro de banco.
- Config ausente → `CONFIGURACAO` com mensagem indicando a variável (sem valor).
