-- ODONTOmemory 003: assinatura dos alunos pelo Asaas (Pix, boleto ou cartão na fatura do Asaas).
-- Teste grátis de 14 dias contado de alunos.criado_em; depois, sem assinatura válida, o aluno fica na amostra.

ALTER TABLE alunos
  ADD COLUMN cpf CHAR(11) NULL AFTER email,                -- só dígitos; o Asaas exige para cobrar
  ADD COLUMN asaas_cliente_id VARCHAR(40) NULL AFTER cpf;

CREATE TABLE IF NOT EXISTS assinaturas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  aluno_id INT NOT NULL,
  plano ENUM('mensal','semestral','anual') NOT NULL,
  valor DECIMAL(15,2) NOT NULL,
  status ENUM('pendente','ativa','atrasada','cancelada') NOT NULL DEFAULT 'pendente',
  asaas_assinatura_id VARCHAR(40) NULL,
  valido_ate DATE NULL,                                      -- acesso liberado até esta data (inclusive)
  cancelado_em DATETIME NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_assinaturas_asaas (asaas_assinatura_id),
  KEY ix_assinaturas_aluno (aluno_id, status),
  CONSTRAINT fk_assinaturas_aluno FOREIGN KEY (aluno_id) REFERENCES alunos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cada cobrança gerada pela assinatura (atualizada pelo webhook do Asaas)
CREATE TABLE IF NOT EXISTS pagamentos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assinatura_id INT NOT NULL,
  asaas_pagamento_id VARCHAR(40) NOT NULL,
  valor DECIMAL(15,2) NOT NULL,
  status VARCHAR(30) NOT NULL,                               -- status do Asaas: PENDING, RECEIVED, CONFIRMED, OVERDUE, REFUNDED...
  forma VARCHAR(20) NULL,                                    -- PIX, BOLETO, CREDIT_CARD, UNDEFINED
  vencimento DATE NOT NULL,
  pago_em DATE NULL,
  fatura_url VARCHAR(255) NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_pagamentos_asaas (asaas_pagamento_id),
  KEY ix_pagamentos_assinatura (assinatura_id),
  CONSTRAINT fk_pagamentos_assinatura FOREIGN KEY (assinatura_id) REFERENCES assinaturas(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================================
-- REVERSÃO (rodar só para desfazer esta migration; apaga o histórico de assinaturas e pagamentos)
-- ==========================================================
-- DROP TABLE IF EXISTS pagamentos;
-- DROP TABLE IF EXISTS assinaturas;
-- ALTER TABLE alunos DROP COLUMN asaas_cliente_id, DROP COLUMN cpf;
