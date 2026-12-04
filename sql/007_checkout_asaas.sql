-- ODONTOmemory 007: assinaturas pelo Checkout do Asaas (só cartão de crédito, sem débito).
-- A assinatura nasce no Asaas quando o aluno paga o Checkout; a cobrança e a assinatura vêm com "checkoutSession",
-- e o webhook usa este campo para achar a linha e gravar o asaas_assinatura_id.

ALTER TABLE assinaturas
  ADD COLUMN asaas_checkout_id VARCHAR(40) NULL AFTER asaas_assinatura_id,
  ADD UNIQUE KEY uk_assinaturas_checkout (asaas_checkout_id);


-- ==========================================================
-- REVERSÃO
-- ==========================================================
-- ALTER TABLE assinaturas DROP INDEX uk_assinaturas_checkout, DROP COLUMN asaas_checkout_id;
