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
