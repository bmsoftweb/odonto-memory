-- ODONTOmemory 009: de qual anúncio o aluno veio (utm_campaign e utm_content do link, gravados no cadastro).
-- Assinantes por anúncio:
--   SELECT a.utm_campaign, a.utm_content, COUNT(DISTINCT a.id) AS cadastros, COUNT(DISTINCT IF(s.valido_ate IS NOT NULL, a.id, NULL)) AS pagantes
--     FROM alunos a LEFT JOIN assinaturas s ON s.aluno_id = a.id
--    WHERE a.utm_campaign IS NOT NULL GROUP BY a.utm_campaign, a.utm_content;

ALTER TABLE alunos
  ADD COLUMN utm_campaign VARCHAR(80) NULL,
  ADD COLUMN utm_content VARCHAR(80) NULL;


-- ==========================================================
-- REVERSÃO
-- ==========================================================
-- ALTER TABLE alunos DROP COLUMN utm_campaign, DROP COLUMN utm_content;
