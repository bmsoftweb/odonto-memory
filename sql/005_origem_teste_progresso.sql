-- ODONTOmemory 005: nova origem de questão "Teste de Progresso" (provas internas dos cursos, ex.: UNIFESO, FPS).

ALTER TABLE questoes
  MODIFY COLUMN origem ENUM('autoral','professor','concurso','residencia','vestibular','enade','teste_progresso') NOT NULL DEFAULT 'autoral';


-- ==========================================================
-- REVERSÃO (rodar só para desfazer esta migration)
-- ==========================================================
-- UPDATE questoes SET origem = 'autoral' WHERE origem = 'teste_progresso';
-- ALTER TABLE questoes
--   MODIFY COLUMN origem ENUM('autoral','professor','concurso','residencia','vestibular','enade') NOT NULL DEFAULT 'autoral';
