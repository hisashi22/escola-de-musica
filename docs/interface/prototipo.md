# Protótipo de interface — Escola de Música (frente Anna)

**Status:** aprovado pela Anna em 29/11/2026 ("pode seguir"). Defaults registrados em `docs/interface/decisoes.md`.

**Implementação (29/11/2026):** concluídos os marcos de fundação, Login/Shell/Dashboard, cadastros (Alunos, Professores, Instrumentos físicos e de estudo), Ensino (Turmas, Matrículas, Aulas com troca de status), Financeiro (Mensalidades com consulta de saldo, Pagamentos, Produtos com cotação), Operação (Empréstimos com devolução, Lembretes com simulação/confirmação) e Utilitários (Tradução). Permanece como placeholder apenas **Configurações / sobre**, que não consome nenhum canal do contrato. Nenhum contrato novo foi criado.

**Fonte de verdade dos dados:** `docs/contratos-ipc.md` e `src/shared/tipos.ts` (Hisashi). Este protótipo **não cria canais novos** e **não define regras de negócio**: apenas organiza o que o backend já expõe em fluxos de uso.

---

## 1. Premissas de stack (confirmação pendente — ver `decisoes.md`, pergunta P1)

- **React 19 + TypeScript + electron-vite** — já é o que o projeto usa (`package.json` e `src/renderer/main.tsx`); não há decisão nova a tomar.
- **CSS puro com CSS Modules** (`.module.css`), sem Tailwind: não há dependência ou configuração de Tailwind no projeto, e CSS Modules mantém escopo por componente sem adicionar etapa ao build.
- **Navegação em memória** (`useState` + `context` leve), sem react-router: são poucas telas, não há URL no desktop e o histórico do navegador não faz sentido na janela Electron.
- **Formulários**: estado local controlado com validação pequena no cliente (`src/renderer/hooks/useForm.ts`); erros do backend (`VALIDATION_ERROR.detalhes`) são exibidos campo a campo. Validação do cliente é *feedback*, nunca autoridade.
- **Sem biblioteca de UI, ícones ou datas externas**: a base já tem só React; componentes visuais serão próprios, apresentacionais e testáveis. Formatação pt-BR via `Intl` nativo.

---

## 2. Modelo mental da aplicação

```
Login → (sessão hidratada em auth:sessao) → Shell (sidebar + topbar)
                                              ├─ Dashboard
                                              ├─ Cadastros (Alunos, Professores, Instrumentos, Instrumentos de estudo)
                                              ├─ Ensino (Turmas, Aulas, Matrículas)
                                              ├─ Financeiro (Mensalidades, Pagamentos, Produtos e cotação)
                                              ├─ Operação (Empréstimos, Lembretes)
                                              ├─ Utilitários (Tradução)
                                              └─ Configurações / sobre
```

**Regra de ouro da UI:** esconder ação não permitida é cortesia; **não é segurança**. A matriz em `docs/seguranca.md` é aplicada no backend. A interface só reflete `usuario.perfil` recebido em `auth:sessao`/`auth:login` e reage a `NAO_AUTORIZADO` com mensagem "Você não tem permissão para esta ação" — nunca com erro cru.

---

## 3. Fluxos principais

### F1 — Entrar e saber quem está usando

1. Ao abrir, `auth:sessao()` decide: com sessão → Shell; sem sessão → Login.
2. Login: e-mail + senha, `auth:login`. Senha com `type="password"", **nunca** preenchida, logada ou persistida; após submit o estado local é limpo.
3. Erros `NAO_AUTENTICADO` (credenciais, conta inativa e bloqueio temporário) usam a **mesma** mensagem genérica — não informar qual campo falhou, seguindo o contrato.
4. `logout` limpa estado local de usuário e volta ao Login.
5. Topbar mostra nome e perfil (badge). Não mostra e-mail completo em locais muy visíveis quando o perfil não for o próprio usuário (máscara leve: `a***@dominio.com`).

### F2 — Dashboard (visão do dia)

Cards CLICAVEIS, cada um com estado de carregamento, vazio e erro próprio:

| Card | Dado de origem (contrato) | Clique leva a |
| --- | --- | --- |
| Alunos ativos | `aluno.listar({ ativo: true })` | Alunos |
| Mensalidades em atraso | `mensalidade.listarAtrasadas({})` | Financeiro / pendências |
| Instrumentos emprestados | `emprestimo.listarAbertos()` | Empréstimos |
| Aulas de hoje e amanhã | `aula.listar({})`, filtrado por data no renderer | Ensino / Aulas |

Lista "Próximas aulas" com turma, professor (via `turma.listar`), data/horário e status. Um card em erro **não derruba** os outros: cada bloco tem seu próprio `estadoDeCarregamento`.

> Observação contratual: não existe canal "dashboard". O Dashboard composição dados de canais existentes; nada é inventado. Se quermos um único canal agregado depois, isso será pedido ao Hisashi em `contratos-necessarios.md` — não feito no renderer.

### F3 — CRUD de cadastros (Alunos, Professores, Instrumentos, Instrumento de estudo)

Padrão único de tela de lista, com variações só nos campos:

```
[Lista]  busca textual + filtros + botão "Novo"
  ├─ Tabela paginada localmente (ordenar por coluna; sem paginação no contrato)
  ├─ Linha: clique abre edição; botão "..." → Editar / Excluir
  ├─ Vazio: ilustração simples + "Cadastrar primeiro registro"
  ├─ Erro: "Não foi possível carregar a lista" + [Tentar novamente]
  ├─ Carregando: skeletons de linha
  └─ Excluir: diálogo de confirmação com nome do item; sucesso → toast discreto
```

**Aluno — particularidades:**

- Abas no formulário: **Dados pessoais**, **Endereço**, **Instrumentos e turmas**.
- CEP com máscara `00000-000` e botão **Buscar endereço** → `cep:consultar`. Durante a chamada, botão vira "Buscando…" e fica desabilitado; sucesso preenche logradouro/complemento/bairro/cidade/UF; erro mostra mensagem amigável e **mantém** o que o usuário já digitou (não apaga nada).
- Campos de endereço continuam editáveis após a busca (ViaCEP não sabe número nem complemento completo).
- "Instrumentos que estuda" e "Turmas" usam `instrumentoEstudo.listar` e `turma.listar` para popular selects; a relação é gravada pelo Hisashi via `matricula` — a tela **não** escreve tabela de relacionamento diretamente. Ver pergunta P3.
- Opt-in de lembrete (`optInLembrete`) e `telegramChatId` ficam em bloco com texto LGPD: "O aluno precisa ter iniciado conversa com o bot". `telegramChatId` é dado pessoal: exibido mascarado e com botão "Mostrar" sob confirmação? **Não** — simpler: mascarar sempre na listagem e mostrar completo só no formulário de edição do próprio registro; ver pergunta P5.

**Professor:** especialidade, contato, turmas vinculadas (somente leitura, derivada de `turma.listar({ professorId })`; a atribuição acontece no cadastro da turma).

**Instrumento físico:** categoria, número de série, estado (badge com cor por `EstadoInstrumento`), disponibilidade (badge), ativo. Exclusão lógica aparece como "Arquivar" na UI para não confundir com apagar.

**Instrumento de estudo:** catálogo simples (nome + descrição).

### F4 — Turmas, matrículas e aulas

- **Turma:** nome, tipo (individual/grupo), professor (select), instrumento/curso sugerido (select opcional), dia da semana, horário, capacidade, ativa.
- **Matrícula:** aluno + turma + instrumento de estudo + data; na listagem, filtro por turma e por aluno. A tela trata `CONFLITO` (matrícula duplicada / capacidade) com mensagem específica.
- **Aulas:** visão semanal (seg–dom) com colunas por dia; cards por horário com turma, status e botão de alterar status. `aula:alterarStatus` é o único canal de mudança — a UI oferece só transições permitidas pela matriz do backend (`docs/decisoes.md`, decisão 15); se o backend devolver `CONFLITO` para uma transição, o card permanece igual e mostra toast de erro.
- Criar/editar/excluir aula pelo mesmo padrão de formulário. Status não é campo livre no formulário de criação: entra como `agendada` (ver pergunta P4).

### F5 — Financeiro (escopo de tela; regras da Ana Júlia)

- **Mensalidades:** lista por aluno/competência/situação; badges `pago`/`parcial`/`atrasado`/`aberta`/`cancelada` — **a cor vem do DTO**, a UI não calcula atraso.
- "Pendências" chama `mensalidade.listarAtrasadas` e usa `saldo.atrasada` e `diasAtraso` para o texto.
- **Pagamentos:** registrar pagamento (`pagamento.criar`), editar e excluir **apenas se o perfil permitir** (recepcionista não exclui — decisão 51); valor em centavos convertido para `R$ 0,00` na tela.
- **Produtos e cotação:** tabela com preço USD, cotação usada (fonte/data), margem em bps e preço final BRL. Botões **Aplicar cotação** (`produto:aplicarCotacao`) e **Ajustar manualmente** (`produto:recalcularPreco` com justificativa obrigatória quando há nova cotação). Uma faixa "conferência manual" mostra a conta (`preço USD × cotação + margem`) **apenas como conferência visual** — quem calcula é o service; a UI não recalcula nem grava resultado.

### F6 — Empréstimos (escopo de tela; regras da Ana Júlia)

- Lista de empréstimos abertos (`emprestimo.listarAbertos`) e histórico (`emprestimo.listar`).
- Registrar saída (`emprestimo.criar`: instrumento, aluno, responsável, data, observação).
- Devolver (`emprestimo:devolver`) com data opcional e confirmação; sucesso atualiza badge do instrumento para disponível sem inventar estado local permanente — recarrega a lista.

### F7 — Tradução

Campo de texto livre, origem/destino (`pt`, `en`, `es`), botão **Traduzir** → `traducao:traduzir`. Resultado em caixa separada com o `aviso` devolvido pelo DTO sempre visível, mais lembrete: "Não cole dados de alunos; o texto é enviado a serviço externo" (conforme `docs/seguranca.md`, item 8). Sem histórico persistido no renderer.

### F8 — Configurações / sobre

- Status das integrações: **sem chaves**. Não existe canal "status de integração" no contrato; a tela mostrará apenas links para `docs/api-integracoes.md`, `docs/contratos-ipc.md`, `docs/seguranca.md` e a versão do app. Ver pergunta P2 — se quermos status real, precisamos pedir canal ao Hisashi.
- Lembretes (admin/recepção conforme matriz): botão **Processar amanhã** com opção `dryRun` e exibição do `ResumoLembretesDTO`; lista de registros (`lembrete:listar`). Nunca exibir chat_id nem conteúdo de mensagem.

---

## 4. Navegação e estados globais

- **Sidebar** com agrupamentos (Cadastros, Ensino, Financeiro, Operação, Utilitários). Itens desabilitados por perfil são **ocultos**, não apenas cinzas, para reduzir tentativas frustradas.
- **Topbar**: nome do usuário, badge do perfil, botão Sair.
- **Rotas internas** são estado `Tela` discriminada por união de tipos; troca de tela limpa mensagens de erro/toast da anterior.
- **Toasts** curtos (sucesso/erro/aviso), empilhados no canto, com `role="status"`/`role="alert"` e disparo por timeout controlado.
- **Modais** para formulários longos e confirmações: `role="dialog"`, `aria-modal`, foco inicial no primeiro campo, fechamento por `Esc` (com confirmação se houver alterações não salvas — pergunta P6).
- **Foco visível** em todos os interativos; contraste mínimo AA; labels sempre associados; tabelas com `<caption>` e `<th scope>`.

### Matriz de visibilidade por perfil (UI)

| Área | admin | professor | recepcionista |
| --- | --- | --- | --- |
| Dashboard | ✓ | ✓ (versão reduzida: só aulas/próximos) | ✓ |
| Alunos (listar/criar/editar) | ✓ | ✓ | ✓ |
| Excluir aluno/estrutura | ✓ | oculto | oculto |
| Professores/instrumentos/turmas/produtos | ✓ | oculto (exceto própria turma em Aulas) | ✓ |
| Aulas + alterar status | ✓ | ✓ nas próprias | ✓ |
| Financeiro | ✓ | oculto | ✓ (sem exclusão) |
| Empréstimos | ✓ | leitura | ✓ |
| Lembretes (processar) | ✓ | oculto | leitura do log |
| Tradução / CEP / cotação | ✓ | ✓ | ✓ |
| Usuários | ✓ | oculto | oculto |

---

## 5. Lista de telas (inventário para os próximos marcos)

| # | Tela | Finalidade | Canais usados |
| --- | --- | --- | --- |
| 1 | Login | autenticar e hidratar sessão | `auth:login`, `auth:sessao`, `auth:logout` |
| 2 | Dashboard | visão do dia + atalhos | `aluno`, `mensalidade`, `emprestimo`, `aula`, `turma` (listar) |
| 3 | Alunos | CRUD + CEP + matrículas | `aluno`, `cep`, `instrumentoEstudo`, `turma`, `matricula` |
| 4 | Professores | CRUD + turmas vinculadas | `professor`, `turma` |
| 5 | Instrumentos físicos | CRUD + disponibilidade | `instrumento` |
| 6 | Instrumentos de estudo | CRUD do catálogo | `instrumentoEstudo` |
| 7 | Turmas | CRUD | `turma`, `professor`, `instrumentoEstudo` |
| 8 | Matrículas | CRUD por turma/aluno | `matricula`, `aluno`, `turma`, `instrumentoEstudo` |
| 9 | Aulas | grade semanal + CRUD + status | `aula`, `turma`, `aula:alterarStatus` |
| 10 | Mensalidades | lista + pendências + saldo | `mensalidade`, `mensalidade:listarAtrasadas`, `calcularSaldo` |
| 11 | Pagamentos | CRUD/registrar | `pagamento` |
| 12 | Produtos e cotação | CRUD + aplicar/ajustar cotação | `produto`, `produto:aplicarCotacao`, `recalcularPreco`, `cotacao` |
| 13 | Empréstimos | lista/CRUD + devolução | `emprestimo`, `emprestimo:devolver`, `listarAbertos` |
| 14 | Tradução | traduzir texto | `traducao:traduzir` |
| 15 | Lembretes (painel) | resumo + log | `lembrete:processarAmanha`, `lembrete:listar` |
| 16 | Configurações / sobre | docs e versão | nenhum |

> Telas 3–13 cobrem os 12 domínios de CRUD do contrato. Cada uma será commitada em marco próprio (ver item 4 do briefing), nunca de uma vez.

---

## 6. O que este protótipo NÃO faz

- Não cria `window.api.foo` novo; usa só o que está em `src/shared/tipos.ts`.
- Não calcula atraso, saldo, preço, disponibilidade, capacidade ou permissão — apenas exibe o que vem do main.
- Não guarda token/chave/senha em storage; não usa `fetch` no renderer; não usa `ipcRenderer`.
- Não promete dados que o contrato não entrega (ex.: "status das integrações" em tempo real, nome do professor dentro do DTO de aula — buscamos via `turma`).
