-- Rastreabilidade do cancelamento de mensalidade (issue #8).
ALTER TABLE mensalidades ADD COLUMN cancelada_por_usuario_id INTEGER;
ALTER TABLE mensalidades ADD COLUMN cancelamento_justificativa TEXT;

-- Estorno: registro positivo e vinculado ao pagamento original; nada é apagado.
CREATE TABLE IF NOT EXISTS estornos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pagamento_id INTEGER NOT NULL,
  valor_cents INTEGER NOT NULL CHECK (valor_cents > 0),
  data_estorno TEXT NOT NULL CHECK (data_estorno GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  usuario_id INTEGER NOT NULL,
  justificativa TEXT NOT NULL,
  metodo TEXT CHECK (metodo IN ('pix', 'dinheiro', 'cartao', 'boleto', 'outro')),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pagamento_id) REFERENCES pagamentos(id) ON DELETE RESTRICT,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_estornos_pagamento ON estornos(pagamento_id);
