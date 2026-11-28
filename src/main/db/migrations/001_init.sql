-- Schema inicial da escola de música.
-- Todas as FKs têm ON DELETE explícito. Valores monetários são inteiros em centavos.

CREATE TABLE IF NOT EXISTS professores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT COLLATE NOCASE UNIQUE,
  telefone TEXT,
  especialidade TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  professor_id INTEGER,
  nome TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  senha_hash TEXT NOT NULL,
  perfil TEXT NOT NULL CHECK (perfil IN ('admin', 'professor', 'recepcionista')),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (professor_id) REFERENCES professores(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS alunos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT COLLATE NOCASE UNIQUE,
  telefone TEXT,
  cep TEXT NOT NULL CHECK (length(cep) = 8),
  logradouro TEXT NOT NULL,
  numero TEXT NOT NULL,
  complemento TEXT,
  bairro TEXT NOT NULL,
  cidade TEXT NOT NULL,
  uf TEXT NOT NULL CHECK (length(uf) = 2),
  opt_in_lembrete INTEGER NOT NULL DEFAULT 0 CHECK (opt_in_lembrete IN (0, 1)),
  telegram_chat_id TEXT,
  consentimento_em TEXT,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS instrumentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL CHECK (categoria IN ('cordas', 'teclas', 'sopro', 'percussao', 'outro')),
  numero_serie TEXT UNIQUE,
  estado TEXT NOT NULL CHECK (estado IN ('otimo', 'bom', 'regular', 'danificado')),
  disponivel INTEGER NOT NULL DEFAULT 1 CHECK (disponivel IN (0, 1)),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS instrumentos_estudo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE,
  descricao TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS turmas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  professor_id INTEGER NOT NULL,
  instrumento_estudo_sugerido_id INTEGER,
  tipo TEXT NOT NULL CHECK (tipo IN ('individual', 'grupo')),
  dia_semana INTEGER NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
  horario TEXT NOT NULL CHECK (horario GLOB '[0-2][0-9]:[0-5][0-9]'),
  capacidade INTEGER NOT NULL CHECK (capacidade > 0),
  ativa INTEGER NOT NULL DEFAULT 1 CHECK (ativa IN (0, 1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (tipo = 'grupo' OR capacidade = 1),
  FOREIGN KEY (professor_id) REFERENCES professores(id) ON DELETE RESTRICT,
  FOREIGN KEY (instrumento_estudo_sugerido_id) REFERENCES instrumentos_estudo(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS matriculas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aluno_id INTEGER NOT NULL,
  turma_id INTEGER NOT NULL,
  instrumento_estudo_id INTEGER NOT NULL,
  data_matricula TEXT NOT NULL CHECK (data_matricula GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  ativa INTEGER NOT NULL DEFAULT 1 CHECK (ativa IN (0, 1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (aluno_id, turma_id),
  FOREIGN KEY (aluno_id) REFERENCES alunos(id) ON DELETE CASCADE,
  FOREIGN KEY (turma_id) REFERENCES turmas(id) ON DELETE CASCADE,
  FOREIGN KEY (instrumento_estudo_id) REFERENCES instrumentos_estudo(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS aulas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  turma_id INTEGER NOT NULL,
  data TEXT NOT NULL CHECK (data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  horario TEXT NOT NULL CHECK (horario GLOB '[0-2][0-9]:[0-5][0-9]'),
  status TEXT NOT NULL CHECK (status IN ('agendada', 'realizada', 'reposicao', 'cancelada')),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (turma_id, data, horario),
  FOREIGN KEY (turma_id) REFERENCES turmas(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS mensalidades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aluno_id INTEGER NOT NULL,
  competencia TEXT NOT NULL CHECK (competencia GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  valor_cents INTEGER NOT NULL CHECK (valor_cents > 0),
  vencimento TEXT NOT NULL CHECK (vencimento GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  status TEXT NOT NULL CHECK (status IN ('aberta', 'paga', 'atrasada', 'cancelada')),
  cancelada_em TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (aluno_id, competencia),
  FOREIGN KEY (aluno_id) REFERENCES alunos(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS pagamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mensalidade_id INTEGER NOT NULL,
  valor_pago_cents INTEGER NOT NULL CHECK (valor_pago_cents > 0),
  data_pagamento TEXT NOT NULL CHECK (data_pagamento GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  metodo TEXT NOT NULL CHECK (metodo IN ('pix', 'dinheiro', 'cartao', 'boleto', 'outro')),
  observacao TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (mensalidade_id) REFERENCES mensalidades(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS emprestimos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  instrumento_id INTEGER NOT NULL,
  aluno_id INTEGER NOT NULL,
  responsavel_usuario_id INTEGER,
  data_saida TEXT NOT NULL CHECK (data_saida GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  data_devolucao TEXT,
  observacao TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (instrumento_id) REFERENCES instrumentos(id) ON DELETE RESTRICT,
  FOREIGN KEY (aluno_id) REFERENCES alunos(id) ON DELETE RESTRICT,
  FOREIGN KEY (responsavel_usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  preco_usd_cents INTEGER CHECK (preco_usd_cents >= 0),
  cotacao_usd_brl_micros INTEGER CHECK (cotacao_usd_brl_micros > 0),
  cotacao_fonte TEXT CHECK (cotacao_fonte IN ('frankfurter', 'manual')),
  cotacao_data TEXT,
  justificativa_ajuste TEXT,
  margem_bps INTEGER NOT NULL DEFAULT 0,
  preco_brl_cents INTEGER CHECK (preco_brl_cents >= 0),
  estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS lembretes_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aula_id INTEGER NOT NULL,
  aluno_id INTEGER NOT NULL,
  canal TEXT NOT NULL CHECK (canal IN ('telegram')),
  status TEXT NOT NULL CHECK (status IN ('enviado', 'falhou', 'dry_run', 'pulado')),
  tentativas INTEGER NOT NULL DEFAULT 0,
  enviado_em TEXT,
  detalhes TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (aula_id, aluno_id),
  FOREIGN KEY (aula_id) REFERENCES aulas(id) ON DELETE CASCADE,
  FOREIGN KEY (aluno_id) REFERENCES alunos(id) ON DELETE RESTRICT
);

-- Índices de consulta e integridade.
CREATE INDEX IF NOT EXISTS idx_usuarios_professor ON usuarios(professor_id);
CREATE INDEX IF NOT EXISTS idx_alunos_nome ON alunos(nome);
CREATE INDEX IF NOT EXISTS idx_alunos_cep ON alunos(cep);
CREATE INDEX IF NOT EXISTS idx_turmas_professor ON turmas(professor_id);
CREATE INDEX IF NOT EXISTS idx_matriculas_aluno ON matriculas(aluno_id);
CREATE INDEX IF NOT EXISTS idx_matriculas_turma ON matriculas(turma_id);
CREATE INDEX IF NOT EXISTS idx_aulas_turma_data ON aulas(turma_id, data);
CREATE INDEX IF NOT EXISTS idx_mensalidades_aluno_vencimento ON mensalidades(aluno_id, vencimento);
CREATE INDEX IF NOT EXISTS idx_pagamentos_mensalidade ON pagamentos(mensalidade_id);
CREATE INDEX IF NOT EXISTS idx_emprestimos_aluno ON emprestimos(aluno_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_emprestimos_instrumento_aberto
  ON emprestimos(instrumento_id) WHERE data_devolucao IS NULL;
CREATE INDEX IF NOT EXISTS idx_produtos_ativo ON produtos(ativo);
CREATE UNIQUE INDEX IF NOT EXISTS uq_lembretes_aula_aluno ON lembretes_log(aula_id, aluno_id);
