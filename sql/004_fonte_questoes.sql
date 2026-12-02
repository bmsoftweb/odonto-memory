-- ODONTOmemory 004: de onde vem cada questão (autoral, professor, concurso, residência, vestibular, ENADE).
-- Na tela do aluno vira a linha "VUNESP · 2025 · Prefeitura de Itatiba-SP · Dentista" (ou "Adaptada de ...").

ALTER TABLE questoes
  ADD COLUMN origem ENUM('autoral','professor','concurso','residencia','vestibular','enade') NOT NULL DEFAULT 'autoral' AFTER explicacao,
  ADD COLUMN banca VARCHAR(60) NULL AFTER origem,            -- VUNESP, FGV, Cebraspe, Fuvest...
  ADD COLUMN instituicao VARCHAR(120) NULL AFTER banca,      -- Prefeitura de Itatiba-SP, USP...
  ADD COLUMN ano SMALLINT NULL AFTER instituicao,
  ADD COLUMN cargo VARCHAR(120) NULL AFTER ano,              -- cargo do concurso ou curso do vestibular
  ADD COLUMN numero_questao SMALLINT NULL AFTER cargo,       -- número na prova original (conferência)
  ADD COLUMN adaptada TINYINT(1) NOT NULL DEFAULT 0 AFTER numero_questao,
  ADD KEY ix_questoes_origem (origem, banca, ano);

-- Questões já escritas por professores
UPDATE questoes SET origem = 'professor' WHERE autor_id IS NOT NULL;


-- ==========================================================
-- REVERSÃO (rodar só para desfazer esta migration)
-- ==========================================================
-- ALTER TABLE questoes
--   DROP KEY ix_questoes_origem,
--   DROP COLUMN adaptada,
--   DROP COLUMN numero_questao,
--   DROP COLUMN cargo,
--   DROP COLUMN ano,
--   DROP COLUMN instituicao,
--   DROP COLUMN banca,
--   DROP COLUMN origem;
