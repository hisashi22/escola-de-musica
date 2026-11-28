# Decisões técnicas e justificativas

Cada decisão não óbvia ganha um parágrafo para que qualquer membro consiga explicá-la na avaliação. Os pontos ainda aguardando confirmação estão em `docs/decisoes-abertas.md`.

## 1. SQLite com `better-sqlite3`

Escolhemos `better-sqlite3` porque o sistema é desktop e monousuário por máquina: não há servidor para gerenciar, o banco é um arquivo local e a API síncrona simplifica transações e prepared statements. Na versão 13 o pacote já distribui prebuilds N-API por plataforma, então não há rebuild nem dependência de Python/node-gyp no Windows; isso foi confirmado na etapa 1 com teste de abertura e `PRAGMA` em banco em memória. Alternativas como `sql.js` (SQLite em WebAssembly) foram descartadas por não terem FK/WAL com a mesma simplicidade e por exigirem persistência manual do arquivo.

## 2. Dinheiro em inteiros

Valores monetários são `INTEGER` em centavos e a cotação USD/BRL é `INTEGER` em micros. Evitamos `REAL` porque soma de pagamentos parciais e margem de revenda acumulariam erro de ponto flutuante; com inteiros, o arredondamento acontece em um único ponto do service e é reproduzível nos testes.

## 3. Instrumento estudado separado do instrumento físico

Criamos o catálogo `instrumentos_estudo` e colocamos a FK em `matriculas.instrumento_estudo_id`. Um mesmo aluno pode estudar piano em uma turma e violão em outra; se o instrumento estivesse em `alunos`, perderíamos essa nuances; se estivesse em `instrumentos`, confundiríamos o bem físico da escola com o curso. A turma guarda apenas uma **sugestão** de instrumento para filtros e UX; a fonte da verdade é a matrícula.

## 4. Exclusão lógica para entidades com histórico

`alunos`, `professores`, `instrumentos` e `produtos` têm coluna `ativo`. O canal `excluir` marca `ativo = 0` e remove da listagem padrão. Isso preserva mensalidades, empréstimos e auditoria (FKs `RESTRICT`) e ainda satisfaz o CRUD do ponto de vista do usuário. Exclusão física total ficaria apenas para rotura administrativa, fora da UI.

## 5. Status de mensalidade como cache derivado

`mensalidades.status` existe para consultas rápidas, mas a fonte da verdade é `valor_cents`, `vencimento` e a soma de `pagamentos`. Sempre que um pagamento é criado/atualizado, o service recalcula e persiste o status. Assim evitamos divergência entre "pago", "parcial" e "atrasado" e simplificamos a regra: atrasada = vencida **e** saldo > 0.

## 6. Lembrete no máximo uma vez

`lembretes_log` tem `UNIQUE(aula_id, aluno_id)`. O agendador faz upsert dessa linha: status `enviado` ou `dry_run` é terminal e bloqueia reenvio; status `falhou` pode ser atualizado com `tentativas++` até o limite. Isso permite recuperar de uma falha temporária sem correr o risco de mandar duas mensagens para o mesmo aluno/aula.

## 7. Resposta discriminada em vez de exceções atravessando IPC

Todos os handlers devolvem `Resposta<T> = { ok: true, dados } | { ok: false, erro }`. Exceções inesperadas são convertidas no controller para `ErroApp` com mensagem genérica. Isso obriga o renderer a tratar erro explicitamente e evita vazar stack trace, SQL ou token para a interface.

## 8. Sessão ligada ao `webContents`, sem token no renderer

O main mantém `Map<webContentsId, UsuarioDTO>`. O renderer nunca recebe token de sessão nem senha; cada chamada IPC é autorizada pelo remetente. Isso reduz superfície de roubo de token e funciona bem em app desktop, onde não há servidor compartilhado.

## 9. bcrypt com `bcryptjs` em vez de argon2 nativo

`bcryptjs` é puro JavaScript, evita um segundo módulo nativo no build (além do `better-sqlite3`) e permite custo ajustável por ambiente (default 12). Argon2id é mais resistente a GPU, mas o threat model aqui é máquina local com acesso controlado; a simplicidade de build vale mais neste projeto acadêmico.

## 10. zod no main, não só no renderer

O preload tipa e limita canais, mas qualquer processo renderer comprometido poderia chamar `ipcRenderer.invoke` diretamente. Por isso todo controller valida com schema zod `.strict()` e rejeita campos extras. A mesma validação protege respostas de APIs externas antes de entrarem no domínio.

## 11. Adaptadores com interface comum

Cada API tem uma classe que implementa `IntegracaoAdapter<TEntrada, TSaida>` e recebe `fetch`/config por injeção. O service depende da interface. Assim trocar provedor não muda regra de negócio, e os testes substituem o adapter por um mock determinístico (inclusive para simular queda de rede e limite de cota).

## 12. Frankfurter como fonte de cotação

Frankfurter é gratuito, sem chave, permite cache e fornece taxas de referência com data — exatamente o necessário para precificação e auditoria. Serviços "tempo real" ou que exigem chave adicionariam custo e complexidade sem benefício para revenda de instrumentos. A cotação usada é gravada no produto, junto da fonte e da data; ajuste manual exige justificativa.

## 13. MyMemory com aviso obrigatório

MyMemory tem cota anônima conhecida (5.000 caracteres/dia) e responde com aviso de cota dentro de um HTTP 200; o adapter detecta isso explicitamente. Como tradução automática pode errar termos musicais, todo resultado carrega um `aviso` de conferência humana e a UI deve exibir os idiomas origem/destino.

## 14. Telegram para lembretes

Default sugerido: Telegram Bot por ser gratuito dentro dos limites e simples de configurar. A desvantagem é o bot não poder iniciar conversa: o aluno precisa enviar `/start`, o que acaba reforçando o consentimento. Twilio/WhatsApp é a alternativa se a escola cobrir o custo por mensagem; o adaptador isola a troca.

## 15. MCP e RAG não entram no produto agora

As APIs são chamadas determinísticas feitas pelo main; não há agente de IA no produto que precise de MCP, nem corpus documental que justifique RAG. OpenCode é ferramenta de desenvolvimento da equipe, não componente do sistema. Se um assistente ou glossário evoluir, o registro em `docs/plano-de-trabalho.md` mostra por onde a decisão seria revisitada.

## 16. Renderer independente de framework

O contrato é `window.api`, não React. React + TypeScript é o default sugerido para a Anna, mas a frente do Hisashi não trava a escolha: desde que o renderer consuma os canais tipados, qualquer framework com TS funciona. Isso evita que a arquitetura do backend dependa de decisão de UX que ainda não foi fechada.

## 17. Testes com banco em memória e adapters mockados

Vitest roda services contra um SQLite `:memory:` aplicando as mesmas migrations, e adapters recebem `fetch` falso. Assim testamos regras de negócio e caminhos de erro sem Electron, sem rede e sem sujar o banco real do desenvolvedor.

## 18. Logs mascarados por chave

Um único `logger.ts` aplica máscara em `senha`, `senha_hash`, `token`, `chat_id`, `telegram_chat_id` e e-mail. Centralizar evita que cada desenvolvedor esqueça um `console.log` com dado sensível em algum adapter.

## 19. SQL das migrations importado como texto

Os arquivos `.sql` são importados com `?raw` pelo `Migrador`. Assim o mesmo arquivo serve ao `electron-vite dev` e ao bundle de produção, sem ler disco em runtime (o caminho de `app.getAppPath()` muda quando o app é empacotado) e sem duplicar SQL em string dentro de `.ts`. A declaração de tipos vem de `src/types/assets.d.ts`.

## 20. Tabela `_migrations` e aplicação transacional

Cada migration é aplicada dentro de uma transação que também grava `versao` e `nome` em `_migrations`. Se um `exec` falhar no meio, o banco não fica com schema pela metade e a migration será tentada de novo na próxima inicialização. A ordem do array em `migrador.ts` é a ordem de aplicação; migrations já publicadas nunca são reordenadas nem editadas — mudanças passam por um novo arquivo.

## 21. Índice único parcial para empréstimo aberto

`emprestimos` não usa `UNIQUE(instrumento_id)` porque o mesmo bem pode ser emprestado várias vezes ao longo do tempo. O que não pode existir é **mais de um empréstimo sem devolução**, então usamos `CREATE UNIQUE INDEX ... WHERE data_devolucao IS NULL`. Isso garante a regra no banco (e não só no service) sem bloquear o histórico. O mesmo padrão é usado no log de lembretes, que já tem `UNIQUE(aula_id, aluno_id)` na tabela.

## 22. Repositório base com validação de nomes e cache de statements

`RepositorioBase` monta SQL com nomes de coluna vindos apenas das subclasses e valida cada identificador com regex antes de usar; valores do chamador entram sempre como parâmetros `?`. A validação é chamada no primeiro uso em vez do construtor porque, em JavaScript, os campos da subclasse só são inicializados **depois** do `super()` — validar no construtor do pai via `this.colunas` lançava `undefined`. Os `Statement`s preparados ficam em cache por string de SQL, evitando recompilação a cada chamada.

## 23. `colunasVisiveis` para usuários

`RepositorioUsuarios` declara `senha_hash` entre as colunas graváveis, mas a lista de leitura omite esse campo. O login precisa do hash (`obterPorEmailComHash`), enquanto a listagem/DTO nunca o devolve. Isso evita que um futuro `listar()` de usuários vaze credenciais para o renderer por acidente.

## 24. Seed de instrumentos de estudo em migration separada

A `002_seed_instrumentos_estudo.sql` usa `INSERT OR IGNORE` e fica distinta do schema. Assim o catálogo mínimo é reprodutível em qualquer máquina, mas não polui a migration estrutural — se a escola quiser editar o catálogo depois, não precisa mexer em `001_init.sql`.

## 25. Entrada `unknown` limite a fronteira IPC

Todos os métodos públicos dos services recebem `unknown` e só confiam no valor depois de `schema.parse(...)`. Nenhum handler usa `as` para transformar o que veio do renderer. Isso honra a decisão 10 na prática: um renderer comprometido não consegue escolher colunas SQL nem campos extras.

## 26. Um único conversor de erro para `Resposta<T>`

`responder()` executa o service e transforma `ErroDeDominio`, `ZodError` e `SQLITE_CONSTRAINT_*` em `ErroApp`. Qualquer outra exceção vira `INTERNO` com mensagem genérica e é registrada no log com máscara. Assim o renderer sempre recebe o discriminated union e nunca vê stack, SQL ou token.

## 27. Exclusão lógica centralizada no service

`ServicoCrud` consulta `campoAtivo`/`colunaAtiva`: `excluir` atualiza `ativo = 0` (ou `ativa = 0`) em vez de apagar a linha, e `listar` oculta inativos a menos que o chamador peça `ativo: false`. Isso evita que cada service reimplemente a regra e mantém as FKs `RESTRICT` intactas. Entidades sem histórico próprio (aulas, pagamentos, empréstimos, mensalidades) continuam com exclusão física.

## 28. Transição de aula como autômato finito

A tabela `TRANSICOES_AULA` define explicitamente o que é permitido: `agendada` pode virar `realizada`, `reposição` ou `cancelada`; `reposição` pode virar `realizada` ou `cancelada`; `realizada` e `cancelada` são terminais. `alterarStatus` e `atualizar` compartilham a mesma validação, para não haver dois caminhos com regras diferentes.

## 29. Status de mensalidade derivado e persistido

`calcularSaldo` usa `valor_cents`, a soma de pagamentos e o relógio injetado para derivar `paga`, `atrasada` ou `aberta`. Toda criação/alteração/exclusão de pagamento recalcula o status gravado, em transação. O relógio é injetado porque "atrasado" depende da data atual; nos testes ele é fixo, então `diasAtraso` é determinístico.

## 30. Empréstimo e disponibilidade na mesma transação

Criar empréstimo marca `instrumentos.disponivel = 0` e devolver marca `1` dentro da mesma transação SQLite do `INSERT`/`UPDATE`. Sem isso, uma falha entre as duas operações deixaria o bem indisponível sem empréstimo ativo (ou vice-versa). A checagem de service complementa o índice único parcial da migration com mensagens amigáveis.

## 31. Preço BRL com arredondamento único

`calcularPrecoBrlCents` faz toda a conta em inteiros (`USD cents × micros × (10000 + bps) / 1e6 / 10000`) e arredonda só no fim. Cotação informada manualmente exige justificativa e grava `cotacao_fonte='manual'`; a busca automática no Frankfurter entra na etapa 5 e reaproveita o mesmo método.

## 32. Hash de senha já no service de usuário

`ServicoUsuarios` usa `hashSync` do `bcryptjs` com `bcryptRounds` do ambiente na criação e na troca de senha. A sincronia evita espalhar `async` por todos os services nesta etapa, e o custo 4 nos testes mantém a suíte rápida. `colunasVisiveis` do repositório garante que `senha_hash` nunca apareça em `listar` ou `obter`. Login, sessão e RBAC ficam para a etapa 4.

## 33. Matrícula validada em transação

Capacidade da turma, duplicata `aluno+turma`, vínculos ativos e exclusão lógica são verificados no service dentro da transação que faz o `INSERT`. O repositório continua com `UNIQUE(aluno_id, turma_id)` como última linha de defesa; a checagem prévia só melhora a mensagem de erro e impede que a exclusão lógica esconda uma duplicata.

## 34. Sessão em memória indexada por `webContents.id`

`GerenciadorSessoes` guarda `Map<webContentsId, UsuarioDTO>`. O renderer nunca recebe token, JWT ou cookie: o handler lê `event.sender.id` e usa essa identidade para autorizar. Um script injetado no renderer não consegue trocar de usuário porque não há identificador de sessão trafegando no IPC. A cada chamada protegida o usuário é recarregado do banco; desativá-lo derruba a sessão imediatamente.

## 35. Limite de tentativas por remetente

Cinco falhas de credencial em 15 minutos por `webContents.id` bloqueiam novos logins com `NAO_AUTORIZADO`. Apenas `NAO_AUTENTICADO` entra na contagem — payload inválido é erro de schema e não indica força bruta. O relógio é injetado (`agoraMs`) para que a janela seja testável sem `sleep`, e o contador é limpo após login ou logout.

## 36. Matriz RBAC centralizada em `PermissoesService`

A matriz é declarada uma única vez como pares `ação + recurso`. `admin` pode tudo; `professor` lê/cadastra/editar alunos, turmas, matrículas e aulas das próprias turmas e só lê empréstimos; `recepcionista` faz cadastros e financeiro, mas não exclui nada, não mexe em usuários e não dispara lembretes. Cada canal passa por `exigir()` antes de chamar o service. Canais ainda não implementados também exigem sessão e perfil — nenhum handler "neutro" escapa da matriz.

## 37. Escopo de professor resolvido em memória

`EscopoService` deriva os ids permitidos a partir de `turmas → matrículas → alunos/aulas/emprestimos` usando os repositórios, sem montar SQL dinâmico. Listagens são filtradas depois do service; operações com id alvo são verificadas antes. O custo é linear e aceitável num banco SQLite local, e a regra fica legível em um único lugar. Professor sem `professor_id` vinculado recebe conjunto vazio (fail-closed).

## 38. Professor pode criar aluno, mas só edita alunos matriculados em suas turmas

Como o vínculo aluno↔turma só existe na matrícula, exigir turma no cadastro do aluno seria artificial. O handler permite `aluno:criar` para professor; para `obter`, `editar` e `excluir` (este último negado pela matriz), o aluno precisa ter matrícula ativa em turma própria. Isso mantém o fluxo "cadastro → matrícula" possível sem abrir escopo sobre o cadastro inteiro.

## 39. Política de senha não é revelada no login

`loginSchema` exige apenas string não vazia; a política forte (12 caracteres, letra, dígito, lista de senhas fracas) vale para criação/troca de senha. Assim uma senha curta errada vira `NAO_AUTENTICADO`, igual a e-mail inexistente ou conta inativa, sem ensinar ao atacante quali requisitos a senha válida precisa cumprir. A mensagem exata é compartilhada pelos três casos.

## 40. Elegibilidade para lembrete é explícita

`ServicoAlunos.listarElegiveisLembrete()` só devolve alunos ativos com `optInLembrete`, `telegramChatId` e `consentimentoEm` preenchidos. Revogar o opt-in limpa chat e consentimento no mesmo `UPDATE`. O agendador da etapa 5 vai consumir esse método em vez de reinterpretar os campos, evitando que um aluno sem consentimento receba mensagem por um caminho alternativo.

## 41. Handlers registráveis para teste

`registrarHandlers` aceita um `RegistradorIpc` injetável (por padrão `ipcMain`). Os testes registram os canais reais num `Map` e disparam listeners com eventos falsos, cobrindo sessão, RBAC e escopo de ponta a ponta sem iniciar o Electron. Isso verifica a ligação canal→service, que os testes de service sozinhos não cobriam.

## 42. Adaptadores injetados, com default fail-closed

`ServicoIntegracoes` e `ServicoLembretes` recebem a interface `Integracoes`; o processo main escolhe os adaptadores concretos a partir do ambiente. Quando nenhum é injetado (testes de domínio), entra `integracoesNaoConfiguradas`, que lança `CONFIGURACAO`. Nenhum service tenta usar `fetch` diretamente, então trocar ViaCEP/Frankfurter/MyMemory/Telegram não altera regra de negócio.

## 43. Política HTTP em um único cliente

`ClienteHttp` concentra `AbortController` (5 s nas consultas, 10 s em mensagens), até três tentativas com backoff 200/400 ms, respeito a `retry-after` e sem retry em 4xx. `urlSegura()` remove query e troca o token do caminho `/bot.../` por `[REDACTED]` antes de logar. Nenhum corpo de resposta com dado pessoal entra no log.

## 44. Cache pequeno e sem escrita automática

ViaCEP usa cache local de 24 h e Frankfurter de 1 h, apenas em memória. `cep:consultar` não altera o banco: o renderer preenche o formulário e `ServicoAlunos` valida de novo ao salvar. A cotação, quando aplicada, grava `cotacao_data` e `cotacao_fonte` no produto para auditoria; sem API e sem cotação anterior, o usuário informa o valor manualmente com justificativa.

## 45. Chamada de API nunca dentro de transação

`produto:aplicarCotacao` valida o produto, busca a cotação e só depois atualiza `preco_brl_cents`, `cotacao_usd_brl_micros`, `cotacao_fonte` e `cotacao_data`. Se a API falha, nenhuma coluna muda. `recalcularPreco` manteve a distinção entre cotação anterior (`cotacao_fonte` preservado) e ajuste manual (`manual` + justificativa obrigatória).

## 46. MyMemory: aviso obrigatório e cota detectada no corpo

O adapter limita o texto a 450 bytes no zod, envia `mt=1` e `de` opcional, e sempre devolve `TraducaoDTO.aviso`. HTTP 200 com `quotaFinished` ou `MYMEMORY WARNING` no texto vira `LIMITE_API` — nunca uma tradução duvidosa persistida. O texto é enviado a terceiro; a UI precisa avisar para não mandar dado sensível.

## 47. Dry-run é uma decisão por envio

`LEMBRETE_DRY_RUN` define o padrão do adaptador, mas `ServicoMensageria.executar` aceita `dryRun` na entrada. O agendador passa o valor resolvido (`entrada.dryRun ?? config`), então o painel pode forçar simulação sem variar variável de ambiente. Com `dryRun: false` e token vazio, o erro é `CONFIGURACAO` — nunca um envio silencioso.

## 48. Lembrete enviado no máximo uma vez por par aula/aluno

O `UNIQUE(aula_id, aluno_id)` de `lembretes_log` é a última linha de defesa; o service verifica `enviado`/`dry_run` antes de chamar o bot e atualiza a mesma linha em novas tentativas (`falhou` até `LEMBRETE_MAX_TENTATIVAS`). O campo `detalhes` fica fora de `colunasVisiveis`, então só guarda código de erro interno e nunca aparece em `lembrete:listar`. `dry_run` entra em `enviadas` no resumo, distinguido por `dryRun: true`.

## 49. Handlers de integração usam o mesmo bloqueio de segurança

`registrarAsync` replica sessão, RBAC e escopo de `registrar`, mas envolve a Promise com `responderAsync`. Assim `cep`, `cotação`, `tradução` e `lembrete` não viram porta dos fundos: são canais assíncronos com o mesmo `Resposta<T>` discriminado e os mesmos códigos de erro dos handlers síncronos.

## 50. Escopo do professor no cadastro de aluno (confirmado)

Item 17 de `docs/decisoes-abertas.md` confirmado pelo Hisashi em 28/11/2026. Mantém a decisão 38 sem alteração de código: professor pode cadastrar aluno sem turma, mas `obter`/`editar` só alcançam alunos com matrícula ativa em turma própria (e `excluir` segue negado). A interface da Anna pode expor "Novo aluno" para professor, desde que as telas de edição respeitem o escopo devolvido pelo service. Se a escola mudar de ideia, basta remover `criar` da matriz em `permissoes.ts` e ajustar `tests/seguranca.test.ts`.

## 51. Sem exclusão de pagamento pela recepcionista (confirmado)

Item 18 confirmado pelo Hisashi em 28/11/2026. `pagamento:excluir` continua negado a todos os perfis exceto `admin`. Se o caixa precisar corrigir um lançamento, a forma segura é um novo pagamento de valor negativo (ou, no futuro, um canal `pagamento:estornar` com auditoria) — nunca apagar o registro original com FKs financeiras `RESTRICT`. A Anna não deve expor "Excluir pagamento" para recepcionista e a Ana Júlia deve desenhar o fluxo de correção com essa regra.

## 52. Dry-run conta como enviada, mas sinalizada (confirmado)

Item 19 confirmado pelo Hisashi em 28/11/2026. `enviadas` em `ResumoLembretesDTO` inclui simulações, distinguidas por `dryRun: true` no nível do resumo, sem custo de mensagem. O painel da Anna pode separar visualmente usando essa flag e a Ana Júlia pode validar o fluxo de consentimento sem confundir simulação com disparo real. Contador separado seria mudança de contrato — exigiria nova decisão antes de alterar o DTO.
