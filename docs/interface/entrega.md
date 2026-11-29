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

## Comandos para revisão (não executados)

```powershell
$git = 'C:\Program Files\Git\cmd\git.exe'
& $git remote add origin https://github.com/hisashi22/escola-de-musica.git
& $git push -u origin feat/interface-anna
gh pr create --base main --head feat/interface-anna --fill
```

Para adicionar `willcotil` como colaborador (somente com autorização e `gh` autenticado):

```powershell
gh api -X PUT repos/hisashi22/escola-de-musica/collaborators/willcotil -f permission=push
```
