# Inventário de componentes reutilizáveis (frente Anna)

**Status:** proposta. Nenhum componente implementado ainda — este documento é o contrato de props para a etapa "componentes-base".

**Regra:** todo componente aqui é **apresentacional**. Recebe dados por `props` e devolve intenção por callbacks. Nenhum componente chama `window.api`; isso fica em `hooks/` e `lib/`. Nenhum componente conhece regra de negócio.

**Implementação da etapa componentes-base:** os genéricos foram agrupados por arquivo para reduzir proliferação de pastas — `components/Form.tsx`, `Feedback.tsx`, `Tabela.tsx`, `Modal.tsx` e `Layout.tsx`, cada um com seu `.module.css`, mais `components/index.ts` como barrel. As props abaixo permanecem a interface pública; o agrupamento é interno.

 Convenção de pastas (dentro de `src/renderer/`):

```
components/   # genéricos: Box, Button, Input, Select, Modal, Toast, Tabela, Badge, etc.
features/     # composições de domínio: AlunoForm, AulaCard, MensalidadeBadge, etc.
hooks/        # useApi, useForm, useMask, useSessao
lib/          # client IPC tipado, formatadores, máscaras, mapa de erros
pages/        # telas que compõem features + components
```

---

## 1. Componentes base (`components/`)

### `Button`

```ts
interface ButtonProps {
  children: React.ReactNode;
  variant?: 'primario' | 'secundario' | 'perigo' | 'fantasma';
  size?: 'sm' | 'md';
  disabled?: boolean;
  loading?: boolean;        // mostra spinner e travando clique
  type?: 'button' | 'submit';
  onClick?: () => void;
  ariaLabel?: string;
}
```

### `Input` / `Select` / `Textarea`

```ts
interface CampoBaseProps {
  id: string;
  label: string;
  value: string;
  onChange(valor: string): void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  erro?: string;            // mensagem do cliente OU devolvida pelo backend
  ajuda?: string;
  autoComplete?: string;
}

interface InputProps extends CampoBaseProps {
  type?: 'text' | 'email' | 'password' | 'date' | 'time' | 'number';
  inputMode?: 'text' | 'numeric' | 'tel' | 'email';
  maxLength?: number;
}

interface Opcao<T extends string = string> {
  value: T;
  label: string;
}

interface SelectProps extends Omit<CampoBaseProps, 'value'> {
  value: string;
  opcoes: readonly Opcao[];
  opcaoVazia?: string;      // default "Selecione…"
}
```

Nota: `label` é obrigatório — campaign de acessibilidade do briefing. Nunca `placeholder` como substituto de label.

### `Checkbox`

```ts
interface CheckboxProps {
  id: string;
  label: string;
  checked: boolean;
  onChange(valor: boolean): void;
  descricao?: string;       // usado no opt-in de lembrete (LGPD)
  erro?: string;
}
```

### `Card` e `StatCard`

```ts
interface CardProps {
  children: React.ReactNode;
  titulo?: string;
  acao?: React.ReactNode;
  className?: string;
}

interface StatCardProps {
  titulo: string;
  valor: number | string;
  descricao?: string;
  icone?: React.ReactNode;
  clicavel?: boolean;
  onClick?: () => void;
  estado: 'carregando' | 'vazio' | 'erro' | 'pronto';
  mensagemErro?: string;
  onTentarNovamente?: () => void;
}
```

`StatCard` é a peça do Dashboard: estados visuais separados por card, para um card em erro não travar os demais.

### `Badge`

```ts
interface BadgeProps {
  texto: string;
  tom: 'neutro' | 'sucesso' | 'aviso' | 'perigo' | 'info';
  title?: string;
}
```

O **valor** vem do DTO (ex.: `StatusMensalidade`); o **tom** é decidido por um mapa puro em `lib/formato.ts`, não dentro da feature.

### `Tabela<T>`

```ts
interface Coluna<T> {
  chave: string;
  titulo: string;
  largura?: string;
  alinhar?: 'esquerda' | 'direita' | 'centro';
  renderizar(item: T): React.ReactNode;
  ordenarPor?: (item: T) => string | number;
}

interface TabelaProps<T> {
  colunas: readonly Coluna<T>[];
  itens: readonly T[];
  chave(item: T): string | number;
  estado: 'carregando' | 'vazio' | 'erro' | 'pronto';
  mensagemVazia?: string;
  acaoVazia?: React.ReactNode;   // botão "Cadastrar primeiro…"
  mensagemErro?: string;
  onTentarNovamente?: () => void;
  aoClicarLinha?: (item: T) => void;
  acoes?: (item: T) => React.ReactNode;
  legenda?: string;              // vira <caption>
}
```

Genérica, sem conhecimento de domínio. Ordenação é local e opcional via `ordenarPor`.

### `Modal`

```ts
interface ModalProps {
  aberto: boolean;
  titulo: string;
  children: React.ReactNode;
  onFechar(): void;
  rodape?: React.ReactNode;
  tamanho?: 'sm' | 'md' | 'lg';
  fecharComEsc?: boolean;        // default true; ver pergunta P6
  bloquearFechar?: boolean;      // quando há alterações não salvas
}
```

`role="dialog"` + `aria-modal="true"`, foco inicial no primeiro campo, `Esc` e clique no backdrop só fecham quando permitido.

### `ConfirmDialog`

```ts
interface ConfirmDialogProps {
  aberto: boolean;
  titulo: string;
  mensagem: string;
  rotuloConfirmar?: string;      // default "Excluir" / "Arquivar"
  perigo?: boolean;
  onConfirmar(): void;
  onCancelar(): void;
  loading?: boolean;
}
```

Usado por toda ação destrutiva (exclusão lógica e devolução de instrumento).

### `Toast` / `ToastContainer`

```ts
type ToastTipo = 'sucesso' | 'erro' | 'aviso';

interface Toast {
  id: string;
  tipo: ToastTipo;
  mensagem: string;
}

interface ToastContainerProps {
  itens: readonly Toast[];
  onFechar(id: string): void;
}
```

### `EmptyState` e `ErrorState`

```ts
interface EmptyStateProps {
  titulo: string;
  descricao?: string;
  acao?: React.ReactNode;
}

interface ErrorStateProps {
  mensagem: string;
  onTentarNovamente?: () => void;
}
```

### `Skeleton`

```ts
interface SkeletonProps {
  linhas?: number;
  altura?: number;
}
```

### `FormField` (wrapper de layout)

```ts
interface FormFieldProps {
  id: string;
  label: string;
  erro?: string;
  ajuda?: string;
  children: React.ReactNode;
}
```

Evita repetir `<label>/<p role="alert">` em cada input.

### `SectionTitle` e `Toolbar`

```ts
interface SectionTitleProps { titulo: string; subtitulo?: string; acao?: React.ReactNode; }

interface ToolbarProps {
  busca: string;
  onBusca(valor: string): void;
  filtros?: React.ReactNode;
  acoes?: React.ReactNode;      // botão "Novo"
  placeholderBusca?: string;
}
```

### `Avatar`/`UserBadge` e `PerfilBadge`

```ts
interface UserBadgeProps { nome: string; perfil: 'admin' | 'professor' | 'recepcionista'; }
```

### `Sidebar` e `Topbar` (shell)

```ts
interface ItemNavegacao {
  id: string;
  rotulo: string;
  grupo: 'Cadastros' | 'Ensino' | 'Financeiro' | 'Operação' | 'Utilitários' | 'Geral';
  visivelPara: readonly Perfil[];
}

interface SidebarProps {
  itens: readonly ItemNavegacao[];
  perfil: Perfil;
  ativo: string;
  onNavegar(id: string): void;
}

interface TopbarProps {
  usuario: UsuarioDTO;
  onSair(): void;
}
```

---

## 2. Componentes de domínio (`features/`)

Agrupam componentes base e recebem `props` tipadas com DTOs de `src/shared`. Também não chamam API diretamente.

| Componente | Props principais | Observação |
| --- | --- | --- |
| `AlunoForm` | `valores: CriarAlunoInput \| AlunoDTO`, `onSubmit(valores)`, `onBuscarCep(cep)`, `buscandoCep`, `erroCep?`, `instrumentosEstudo[]`, `turmas[]`, `modo: 'criar'\|'editar'` | O callback de CEP é injetado pela page/hook; o form só exibe estados |
| `EnderecoFields` | `valores`, `onChange`, `onBuscarCep`, `buscandoCep`, `erroCep?` | Reaproveitável em outro cadastro que precise de CEP |
| `ProfessorForm` | `valores`, `onSubmit`, `turmasVinculadas: TurmaDTO[]` | Turmas vinculadas em modo leitura |
| `InstrumentoForm` | `valores`, `onSubmit`, `modo` | Selects de categoria/estado com opções do enum |
| `TurmaForm` | `valores`, `onSubmit`, `professores[]`, `instrumentosEstudo[]` | Nenhuma regra de capacidade: backend valida |
| `MatriculaForm` | `valores`, `onSubmit`, `alunos[]`, `turmas[]`, `instrumentosEstudo[]` | Erro `CONFLITO` é repassado como `erroGeral` |
| `AulaForm` | `valores`, `onSubmit`, `turmas[]`, `modo` | Status inicial definido pelo service; ver P4 |
| `GradeSemanal` | `aulas: AulaDTO[]`, `turmas: TurmaDTO[]`, `onAlterarStatus(id, status)`, `onCriar(dia, horario)` | 7 colunas; status trocado por select controlado |
| `MensalidadeBadge` | `status: StatusMensalidade`, `saldo?: SaldoMensalidadeDTO` | COR vem de mapa puro; texto de atrasousa `diasAtraso` |
| `PagamentoForm` | `valores`, `onSubmit`, `mensalidades: MensalidadeDTO[]` | Valor em reais na tela, centavos no payload |
| `ProdutoForm` | `valores`, `onSubmit`, `onAplicarCotacao`, `onRecalcular`, `cotacao?: CotacaoDTO` | Justificativa obrigatória quando nova cotação manual (regra do backend) |
| `EmprestimoForm` | `valores`, `onSubmit`, `instrumentos[]`, `alunos[]`, `usuarios[]` | Só instrumentos disponíveis (dado vem do backend) |
| `TraducaoForm` | `valores`, `onTraduzir`, `resultado?: TraducaoDTO`, `carregando`, `erro?` | `aviso` do DTO sempre renderizado |
| `LembreteResumo` | `resumo: ResumoLembretesDTO` | Mostra `dryRun` com destaque quando `true` |

---

## 3. Hooks (`hooks/`) — onde a API é chamada

```ts
// useApi<T>: executa uma Promise<Resposta<T>> e expõe estado padronizado
type EstadoApi<T> =
  | { estado: 'idle' }
  | { estado: 'carregando' }
  | { estado: 'pronto'; dados: T }
  | { estado: 'erro'; erro: ErroApp };

interface UseApiRetorno<T> {
  estado: EstadoApi<T>;
  executar: () => Promise<void>;
  redefinir(): void;
}
```

`useApi` recebe uma função que chama **somente** `lib/clienteApi.ts`. Não há `ipcRenderer` em nenhum outro arquivo.

```ts
// useForm<T>: estado controlado, validação leve e erros do backend
interface UseFormRetorno<T> {
  valores: T;
  alterar<K extends keyof T>(campo: K, valor: T[K]): void;
  definirValores(valores: T): void;
  erros: Partial<Record<keyof T, string>>;
  erroGeral?: string;
  aplicarErroBackend(erro: ErroApp): void;   // lê erro.detalhes sem 'any'
  validar(): boolean;
  enviar(): Promise<void>;
  enviando: boolean;
  sujo: boolean;
}
```

Outros hooks: `useMask` (CEP/telefone/moeda), `useSessao` (contexto de usuário + RBAC de UI), `useToasts`.

---

## 4. `lib/` — único ponto de contato com o backend

```ts
// lib/clienteApi.ts
export const api: ApiRenderer = window.api;   // tipado, imutável, sem reexport de canais

// lib/erros.ts
export function mensagemAmigavel(erro: ErroApp): string; // nunca devolve stack/detalhe cru
export function camposDoErro(erro: ErroApp): Record<string, string>; //VALIDATION_ERROR

// lib/formato.ts
formatoMoeda(cents: number): string;      // Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
formatoData(iso: string): string;         // dd/mm/aaaa
formatoHora(hhmm: string): string;
mascaraCep(valor: string): string;        // 00000-000
mascaraTelefone(valor: string): string;
somenteDigitos(valor: string): string;
rotuloDiaSemana(dia: number): string;     // 0=domingo ... 6=sábado, conforme contrato
```

`clienteApi` é o **único** lugar que referencia `window.api`. Trocar canal ou tratar erro globalmente se faz aqui.

---

## 5. Regras para os próximos passos

1. Implementar primeiro `lib/` + `components/` + `hooks/`, com testes dos puros (`formato`, `erros`, `useForm` via Vitest + Testing Library se disponível; senão funções puras primeiro).
2. Só depois compor as telas na ordem do protótipo.
3. Se aparecer necessidade de operação nova, **parar** e escrever em `contratos-necessarios.md` — nunca criar atalho no renderer.

**Testes já incluídos:** `tests/interface-componentes.test.tsx` cobre renderização dos estados carregando/vazio/erro, erro de campo com `aria-invalid` e fechamento de modal por `Escape` (jsdom + Testing Library). `tests/interface-login.test.tsx` cobre envio de credenciais, mensagem genérica de falha e limpeza da senha.
