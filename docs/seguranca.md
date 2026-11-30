# Segurança — Escola de Música

## 1. Modelo de ameaças considerado

| Ameaça | Cenário concreto no sistema | Controle |
| --- | --- | --- |
| Injeção de SQL | usuário digita `'; DROP TABLE alunos;--` em nome/CEP | prepared statements em todos os repositórios; zero concatenação de SQL com input |
| Payload malicioso do renderer | chamada IPC com campos extras ou tipos errados | zod `.strict()` no main; allowlist de canais no preload |
| Roubo de credencial | token de API versionado ou logado | `.env` fora do git; token nunca aparece em log/resposta IPC |
| Senha fraca/reuso | senha "123456" no cadastro de usuário | bcrypt com custo 12 + política zod + lista de senhas fracas |
| Acesso indevido a dados | professor consultando alunos de outra turma | RBAC no backend + filtro por `professor_id` no repositório |
| Vazamento via log | chat_id/token/email em console | logger com máscara centralizada por chave |
| Envio duplicado de lembrete | agendador executado duas vezes | `UNIQUE(aula_id, aluno_id)` + status terminal no log |
| Falha externa corrompendo dados | API cai no meio da precificação | chamada HTTP fora da transação; persistência só após validação |
| Exclusão de histórico | recepcionista apaga aluno com mensalidades | exclusão lógica + FKs `RESTRICT` no financeiro |

---

## 2. Autenticação e senhas

- `usuarios.senha_hash` usa **bcrypt** (biblioteca `bcryptjs`, custo 12 configurável por `BCRYPT_ROUNDS`).
- Justificativa do `bcryptjs`: evita um segundo módulo nativo além do `better-sqlite3`, mantém o build previsível no Windows e o custo é ajustável. Argon2id seria preferível em um sistema multiusuário na nuvem; aqui o banco é local e o app é desktop.
- A senha pura existe apenas na memória do renderer durante o submit, trafega no IPC apenas no `auth:login` e é imediatamente descartada após o hash/verificação.
- **Nunca** gravar senha em log, métrica, erro ou DTO. `UsuarioDTO` não contém `senha_hash`.
- Política: mínimo 12 caracteres, ao menos uma letra e um dígito, e não estar em lista local de senhas fracas. Teste cobre senha fraca.
- Sessão: ao logar, o main guarda `Map<webContentsId, UsuarioDTO>`. O renderer não recebe token; cada `invoke` é autorizado pelo `event.sender.id`. Isso impede que um script no renderer forje a identidade de outro usuário.
- Limite local de tentativas: 5 falhas em 15 minutos por `webContents` → `NAO_AUTORIZADO` temporário (mitiga força bruta em máquina compartilhada).

---

## 3. Isolamento Electron

Configuração obrigatória da `BrowserWindow`:

```ts
webPreferences: {
  preload: caminhoDoPreload,
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  webSecurity: true
}
```

- O preload expõe **apenas** `window.api`, com funções que chamam canais fixos em `CANAIS`.
- Não existe `window.require`, `ipcRenderer` direto, `fs`, `child_process` ou acesso a `process.env` no renderer.
- Navegação externa é bloqueada (`setWindowOpenHandler` → nega; `will-navigate` → só origem local). Links externos, se houver, abrem no navegador do sistema com confirmação.
- O main valida novamente tudo que chega pelo IPC; o preload é conveniência de tipagem, não fronteira de confiança.

---

## 4. RBAC — perfis mínimos

| Ação | admin | professor | recepcionista |
| --- | --- | --- | --- |
| Ver todos os alunos | ✓ | somente alunos de suas turmas | ✓ |
| Criar/editar aluno (inclui CEP) | ✓ | ✓ (vinculados às suas turmas) | ✓ |
| Excluir aluno (lógico) | ✓ | ✗ | ✗ |
| Criar/editar professores, instrumentos, turmas, produtos | ✓ | ✗ | ✓ |
| Excluir estrutural (professor, turma, instrumento, produto, usuário) | ✓ | ✗ | ✗ |
| Matrículas e aulas | ✓ | ✓ nas próprias turmas; altera status de aula | ✓; não exclui turma |
| Mensalidades, pagamentos, atrasos | ✓ | ✗ | ✓ (sem apagar estrutura) |
| Cancelar mensalidade | ✓ | ✗ | ✓ (com justificativa) |
| Estornar pagamento | ✓ | ✗ | ✗ |
| Empréstimos/devoluções | ✓ | leitura dos próprios alunos | ✓ |
| Usuários e permissões | ✓ | ✗ | ✗ |
| Usar CEP/tradução/cotação | ✓ | ✓ | ✓ |
| Configurar secrets / variáveis de ambiente | ✓ (fora da UI) | ✗ | ✗ |
| Processar/disparar lembretes manualmente e ver log | ✓ | ✗ | ver log |

Implementação: `PermissoesService.exigir(usuario, acao, recurso)` chamado nos controllers, e filtro de escopo injetado nos repositórios quando `perfil === 'professor'`. A UI pode esconder botões, mas **a decisão final está no backend**.

---

## 5. Banco e dados em repouso

- SQLite local com `PRAGMA foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000`.
- Prepared statements cachados por SQL; nenhuma interpolação de valor do usuário.
- Transações para operações compostas: registrar pagamento + recalcular status; devolver instrumento + atualizar disponibilidade; criar matrícula + checar capacidade.
- Valores em centavos evitam erro de ponto flutuante.
- Arquivo do banco em caminho configurável por `APP_DB_PATH`; diretório criado com permissão restrita ao usuário do sistema.
- Não há criptografia do arquivo SQLite nesta fase: o threat model é de uso local, com SSO/controle de acesso do sistema operacional. Se a escola passar a sincronizar o arquivo em nuvem, revisar esta decisão.

---

## 6. Segredos e configuração

- `.env.example` versionado com todas as variáveis, sem valores reais. `.env` no `.gitignore`.
- `src/main/config/ambiente.ts` valida o `.env` com zod no startup e mensagens claras, por exemplo: `Variável obrigatória ausente: APP_DB_PATH. Copie .env.example para .env.` Nunca imprime o valor.
- Variáveis obrigatórias: `APP_DB_PATH`, `BCRYPT_ROUNDS`.
- Opcionais/degradação: `TELEGRAM_BOT_TOKEN`, `TRADUCAO_EMAIL_CONTATO`, `LEMBRETE_DRY_RUN`, timeouts e URLs base.
- `TELEGRAM_BOT_TOKEN` nunca é enviado ao renderer nem incluído em `ErroApp.detalhes`.
- Rotação de token: basta trocar no `.env` e reiniciar; nenhum código muda.

---

## 7. Validação de entradas

- Todos os canais têm schema zod em `src/shared/schemas.ts`, reutilizado no main.
- Formatos: CEP exatamente 8 dígitos (máscara removida antes), e-mail validado, datas ISO, `HH:MM`, ids inteiros positivos, enums fechados para status/perfil/método.
- Respostas de APIs externas também são validadas com zod no adapter: uma mudança de formato vira `API_EXTERNA`, não dado inválido no banco.
- Nenhum `any`: tipos desconhecidos são `unknown` e passam por validação antes de virar tipo do domínio.

---

## 8. LGPD, consentimento e retenção

- **Minimização:** não coletamos CPF, RG nem dados financeiros de terceiros. Coletamos nome, contato e endereço necessários à gestão e ao lembrete.
- **Consentimento para mensagem:** `alunos.opt_in_lembrete`, `telegram_chat_id` e `consentimento_em`. Sem opt-in, o agendador ignora o aluno. Revogação é simples atualização do aluno (`optInLembrete=false` e limpeza do `chat_id`).
- Bot do Telegram não pode iniciar conversa: o aluno precisa ter iniciado o chat com o bot. A escola deve explicar isso no ato do opt-in; o `chat_id` é tratado como dado pessoal.
- **Tradução:** o texto digitado é enviado ao MyMemory. A UI avisa que o texto sai da aplicação e deve evitar dados sensíveis. Nenhum dado de aluno é enviado automaticamente para tradução.
- **Retenção:** dados cadastrais enquanto a conta estiver ativa; registros financeiros por 5 anos após a última movimentação (prazo contábil comum no Brasil); `lembretes_log` por 2 anos. Após o prazo, exclusão/anonymização (nome substituído, contatos e endereço limpos) mantendo apenas totalizadores financeiros sem identificação.
- **Job:** `ServicoRetencao` roda na inicialização e diariamente no processo main, sem canal IPC. Usa `subtrairAnos` do relógio injetável; só anonimiza alunos `ativo = 0` com última movimentação (mensalidade, pagamento, estorno ou cadastro) anterior ao corte de 5 anos e exclui logs anteriores ao corte de 2 anos. A operação é transacional e idempotente. Datas exatamente no corte são mantidas.
- **Logs:** tokens, `senha`, `senha_hash`, `chat_id`, `telegram_chat_id` e e-mails são mascarados por um replacer central em `seguranca/logger.ts`. Mensagens de erro para o renderer nunca trazem conteúdo de mensagem enviada.

---

## 9. APIs externas

- Timeouts por `AbortController` (5 s para CEP/cotação/tradução; 10 s para mensagens).
- No máximo 2 retentativas, apenas em erro de rede/5xx/429; `400`, `404` e erro de validação não são retentados.
- Backoff 200 ms e 400 ms; respeito a `retry_after` do Telegram quando presente.
- Cache em memória: CEP 24 h, cotação 1 h, tradução por texto+par de idiomas na sessão. Cache nunca substitui validação da resposta.
- Falha de API não abre transação no banco e nunca trava a UI: vira `Resposta` com erro e estado anterior preservado.
