# Entrega da frente de interface — 29/11/2026

**Branch:** `feat/interface-anna` (autoria: `annakllara <annakllara35@gmail.com>`).
**Base:** `main` em `e7e2972` (estado inicial importado da arquitetura).

## Escopo entregue

| Marco | Telas | Canais consumidos |
| --- | --- | --- |
| Fundação | componentes-base, hooks, cliente IPC tipado | nenhum novo |
| Login/Shell/Dashboard | Login, Shell, Dashboard | `auth:*`, `aluno`, `mensalidade`, `emprestimo`, `aula`, `turma`, `professor` |
| Cadastros | Alunos, Professores, Instrumentos físicos, Instrumentos de estudo | `aluno`, `professor`, `instrumento`, `instrumentoEstudo`, `cep`, `turma`, `matricula` |
| Ensino | Turmas, Matrículas, Aulas | `turma`, `matricula`, `aula`, `aula:alterarStatus`, listas de apoio |
| Financeiro | Mensalidades, Pagamentos, Produtos e cotação | `mensalidade`, `mensalidade:calcularSaldo`, `pagamento`, `produto:*`, `cotacao` |
| Operação | Empréstimos, Lembretes | `emprestimo`, `emprestimo:devolver`, `lembrete:*`, listas de apoio |
| Utilitários | Tradução | `traducao:traduzir` |

Permanece como placeholder apenas **Configurações / sobre**: não consome canal do contrato e dependeria de `integracao:status` (item N2 de `contratos-necessarios.md`).

## Verificações finais

- `npm.cmd run typecheck` — OK.
- `npm.cmd test` — **21 arquivos / 117 testes** aprovados.
- `npm.cmd run build` — OK (main, preload e renderer).

JS/TS do renderer sem `any`, sem `ipcRenderer`, sem `fetch`, sem `localStorage/sessionStorage` e sem token/chave/senha persistida ou logada. `window.api` é acessado somente por `src/renderer/lib/clienteApi.ts`.

## Pendências de alinhamento

- N1–N5 em `docs/interface/contratos-necessarios.md` aguardam Hisashi/Ana Júlia; nenhuma bloqueia a interface.
- N4: "parcial" está implementado como **rótulo visual derivado de saldo**; o status oficial continua sendo `SaldoMensalidadeDTO.status`.
- `better-sqlite3` foi instalado com `--ignore-scripts` neste Windows (Node 26 sem Python). Isso não afeta typecheck/teste/build da interface; a reconstrução do binário nativo deve ser tratada pela frente de arquitetura.
- **Colaborador `willcotil` (pendente):** a conta já possui permissão `read`, mas a concessão de `push` não foi possível com a credencial da Anna (`write`, sem admin). A API retornou `404` ao tentar `PUT /collaborators/willcotil`. Precisa ser feito por uma conta admin (Hisashi) pelo caminho abaixo ou por um token com *Administration: write*. Nenhuma alteração foi aplicada no repositório com essa tentativa.

## Revisão no GitHub

Remote `origin` configurado, branch enviada e **PR #6 aberto** (https://github.com/hisashi22/escola-de-musica/pull/6, `main` ← `feat/interface-anna`). A branch foi rebaseada sobre o `main` remoto porque o commit inicial local não tinha histórico comum com o repositório.

Para conceder `push` a `willcotil` (com conta/token admin):

```powershell
# Via site: Settings → Collaborators → Add people → willcotil → Write
# Via gh (com admin):
gh api -X PUT repos/hisashi22/escola-de-musica/collaborators/willcotil -f permission=push
```
