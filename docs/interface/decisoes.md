# Decisões de UI/UX (frente Anna)

**Status:** defaults confirmados pela Anna em 29/11/2026 ("pode seguir"). Decisões marcadas como **Adotada** estão em vigor; pontos que dependem de resposta da equipe seguem sinalizados.

Não repetir aqui decisões de arquitetura/backend — essas estão em `docs/decisoes.md` do Hisashi. Este arquivo registra só escolhas de interface e as razões.

---

## D1 — Stack: React + TypeScript + CSS Modules (Adotada em 29/11/2026)

**Decisão:** manter React 19 (já no `package.json`) e electron-vite; usar CSS Modules para estilos, sem Tailwind e sem biblioteca de componentes.

**Porquê:** o projeto já foi fundado com React/TS pelo Hisashi. Trocar de framework geraria retrabalho sem ganho. CSS Modules dá escopo local por componente e não adiciona dependência nem etapa de build; Tailwind exigiria config nova e classes utilitárias longas em formulários grandes.

**Alternativa descartada:** componentes de UI prontos (MUI/Chakra) — pesados para o escopo, estilo não combinado com a identidade da escola e mais dependências a manter no Electron.

---

## D2 — Navegação em memória, sem react-router (Adotada em 29/11/2026)

**Decisão:** estado discriminado da tela ativa + context de sessão; sidebar controla a troca.

**Porquê:** aplicação desktop não tem URL pública, deep link nem histórico do navegador. Uma união de tipos (`type Tela = 'dashboard' | 'alunos' | ...`) dá autocomplete e evita dependência extra.

**Reversibilidade:** se amanhã houver deep links, trocar por router é local ao Shell.

---

## D3 — Um único cliente IPC tipado (Adotada como princípio, derivado do contrato)

**Decisão:** `src/renderer/lib/clienteApi.ts` é o único arquivo que toca `window.api`. Componentes e features recebem callbacks; hooks chamam o cliente.

**Porquê:** o briefing exige cliente único para trocar canal/tratar erro em um lugar; o contrato do Hisashi já define `window.api` completo. Isso também impede `ipcRenderer` cru no renderer.

---

## D4 — Erro do backend nunca cruado na tela (Adotada como princípio)

**Decisão:** mapear `ErroApp.codigo` para mensagem em pt-BR em `lib/erros.ts`. `VALIDATION_ERROR` vira erros por campo usando `detalhes`; `NAO_AUTENTICADO` sempre diz "E-mail ou senha incorretos" (sem distinção entre conta inativa e bloqueio, conforme contrato); `NAO_AUTORIZADO` diz "Você não tem permissão para esta ação"; `API_EXTERNA`/`TIMEOUT`/`LIMITE_API` dizem que o serviço temporariamente indisponível e sugerem tentar depois; `INTERNO` diz "Ocorreu um erro inesperado. Tente novamente."

**Porquê:** evita vazar stack, caminho de arquivo, token ou dado pessoal; mensagem entendível é requisito explícito do briefing.

---

## D5 — Validação no cliente é feedback, não autoridade (Adotada como princípio)

**Decisão:** máscaras e checagens simples (CEP com 8 dígitos, e-mail, campo obrigatório) apenas aceleram o preenchimento. Todo submit é enviado ao backend, que valida com zod; erros devolvidos são aplicados nos campos correspondentes.

**Porquê:** `docs/seguranca.md` é claro: o main revalida tudo. Duplicar regra de negócio na tela geraria divergência.

---

## D6 — Exclusão lógica chamada de "Arquivar" (Adotada em 29/11/2026)

**Decisão:** onde o backend faz `ativo = false` (aluno, professor, instrumento, produto), o botão/rotulo da UI será **Arquivar** e o diálogo dirá que o registro fica oculto, mas mantém histórico. Onde é exclusão física (matrícula, aula, pagamento pelas regras atuais), manter **Excluir**.

**Porquê:** "Excluir" sugere apagar tudo e assusta o usuário em cadastro com histórico financeiro; "Arquivar" comunica o comportamento real sem inventar funcionalidade.

---

## D7 — Dashboard compõe dados existentes em vez de criar canal (Adotada em 29/11/2026)

**Decisão:** buscar listas com os canais atuais e mostrar cards independentes, cada um com seu próprio estado (carregando/vazio/erro/pronto).

**Porquê:** não inventar canal é regra do briefing. Cards independentes evitam que uma API externa indisponível (ex.: atrasos) deixe o Dashboard inteiro em erro.

**Custo aceito:** 5 chamadas na abertura. Registrado em `contratos-necessarios.md` (N1) para evolução futura.

---

## D8 — CEP preenche, mas não sobrescreve o digitado (Adotada em 29/11/2026)

**Decisão:** botão "Buscar endereço" preenche logradouro/bairro/cidade/UF/complemento quando a API retorna; número e complemento permanecem editáveis. Se a consulta falhar, os valores já digitados são mantidos e um erro amigável aparece ao lado do botão.

**Porquê:** ViaCEP não conhece número; apagar campos do usuário por causa de erro de rede seria péssima UX e poderia perder trabalho.

---

## D9 — Tradução avisa que texto sai da aplicação (Adotada como princípio)

**Decisão:** o aviso devolvido no DTO (`TraducaoDTO.aviso`) é exibido sempre, e o formulário traz texto explícito: "Não cole dados de alunos; o texto é enviado a serviço externo."

**Porquê:** `docs/seguranca.md` exige esse aviso no fluxo de tradução (LGPD).

---

## D10 — Valores monetários: converter só na fronteira da UI (Adotada como princípio)

**Decisão:** o renderer recebe centavos (ou micros para cotação) e formata com `Intl.NumberFormat('pt-BR')` usando `currency: 'BRL'`. Ao enviar, converte texto digitado para inteiro. Nunca usa `float` para cálculo.

**Porquê:** o backend é dono do cálculo; a conversão de exibição não altera o valor e evita erro de ponto flutuante.

---

## D11 — Máscara de dados sensíveis na listagem (Adotada em 29/11/2026)

**Decisão:** e-mail e `telegramChatId` aparecem mascarados em tabelas; o formulário de edição mostra o valor completo somente ao usuário que pode editar aquele registro. Senha nunca é exibida nem preenchida.

**Porquê:** briefing pede máscara de dados sensíveis; `docs/seguranca.md` classifica chat_id como dado pessoal.

---

## D12 — Visão semanal das aulas com join apresentacional (Adotada em 29/11/2026)

**Decisão:** grade seg–dom; cards mostram nome da turma e professor resolvidos por `turma.listar`, sem chamada por linha. Status alterado apenas por `aula:alterarStatus`.

**Porquê:** `AulaDTO` traz ids, não nomes. Fazer join só para exibição (sem regra) evita canal novo; detalhe em `contratos-necessarios.md` (N5).

---

## D13 — Janela mínima e responsividade (Adotada em 29/11/2026)

**Decisão:** layout com sidebar colapsável em larguras menores e tabelas com rolagem horizontal; largura mínima confortável de ~1024 px para o desktop, sem depender de redimensionamento externo.

**Porquê:** o briefing pede layout que não quebre em telas menores. Como é Electron, não precisamos suportar celular — apenas notebooks menores.

---

## Perguntas para a Anna (com sugestão)

As perguntas bloqueantes estão no final da resposta desta etapa. Registro aqui o que depende dela:

| # | Tema | Sugestão |
| --- | --- | --- |
| P1 | CSS Modules vs Tailwind | CSS Modules (D1) |
| P2 | Status das integrações em Configurações | Só documentação por enquanto; pedir `integracao:status` depois (N2) |
| P3 | Onde gerenciar matrícula | Tela própria de Matrículas + seção no cadastro de aluno (protótipo F3/F4) |
| P4 | Status inicial da aula | `agendada`, definido pelo service; UI não oferece status livre na criação |
| P5 | Exibição de chat_id | Mascarado na lista, completo só no formulário (D11) |
| P6 | Fechar modal com alterações não salvas | Confirmar antes de descartar |
| P7 | Perfil padrão para teste local | Criar usuário admin via seed/CLI do Hisashi, não pela UI |
| P8 | Identidade de autor dos commits | Resolvido em 29/11/2026: **annakllara \<annakllara35@gmail.com\>**. Configurar localmente no repositório antes do primeiro commit |
