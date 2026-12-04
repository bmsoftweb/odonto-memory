-- ODONTOmemory 006: plano "1 mês" avulso (cobrança única no Asaas, sem renovação).
-- A linha em assinaturas fica sem asaas_assinatura_id; a cobrança fica em pagamentos e o webhook a acha pelo id do pagamento.

ALTER TABLE assinaturas
  MODIFY plano ENUM('mensal','semestral','anual','avulso') NOT NULL;


-- ==========================================================
-- REVERSÃO (só funciona se não houver nenhuma linha com plano = 'avulso')
-- ==========================================================
-- ALTER TABLE assinaturas MODIFY plano ENUM('mensal','semestral','anual') NOT NULL;
