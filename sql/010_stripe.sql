-- ODONTOmemory 010: cobrança pelo Stripe no lugar do Asaas.
-- As colunas asaas_* ficam só como histórico (nada mais grava nelas).

ALTER TABLE alunos
  ADD COLUMN stripe_cliente_id VARCHAR(100) NULL AFTER asaas_cliente_id;

ALTER TABLE assinaturas
  ADD COLUMN stripe_assinatura_id VARCHAR(100) NULL AFTER asaas_checkout_id,
  ADD COLUMN stripe_checkout_id VARCHAR(100) NULL AFTER stripe_assinatura_id,
  ADD UNIQUE KEY uk_assinaturas_stripe (stripe_assinatura_id),
  ADD UNIQUE KEY uk_assinaturas_stripe_checkout (stripe_checkout_id);

-- stripe_pagamento_id: fatura da assinatura (in_...) ou Checkout do mês avulso (cs_...)
ALTER TABLE pagamentos
  MODIFY asaas_pagamento_id VARCHAR(40) NULL,
  MODIFY fatura_url VARCHAR(1000) NULL,
  ADD COLUMN stripe_pagamento_id VARCHAR(100) NULL AFTER asaas_pagamento_id,
  ADD UNIQUE KEY uk_pagamentos_stripe (stripe_pagamento_id);


-- ==========================================================
-- REVERSÃO (apaga os pagamentos do Stripe, que não têm asaas_pagamento_id)
-- ==========================================================
-- DELETE FROM pagamentos WHERE asaas_pagamento_id IS NULL;
-- ALTER TABLE pagamentos DROP INDEX uk_pagamentos_stripe, DROP COLUMN stripe_pagamento_id,
--   MODIFY asaas_pagamento_id VARCHAR(40) NOT NULL, MODIFY fatura_url VARCHAR(255) NULL;
-- ALTER TABLE assinaturas DROP INDEX uk_assinaturas_stripe, DROP INDEX uk_assinaturas_stripe_checkout,
--   DROP COLUMN stripe_assinatura_id, DROP COLUMN stripe_checkout_id;
-- ALTER TABLE alunos DROP COLUMN stripe_cliente_id;
