-- ODONTOmemory 002: perfil "professor" e questões enviadas por professores parceiros, com revisão do administrador.
-- Questões que já existem (e as importadas pelo JSON) ficam "publicada" pelo DEFAULT.

ALTER TABLE alunos
  MODIFY perfil ENUM('aluno','professor','admin') NOT NULL DEFAULT 'aluno';

ALTER TABLE questoes
  ADD COLUMN autor_id INT NULL AFTER explicacao,
  ADD COLUMN status ENUM('rascunho','em_revisao','publicada','recusada') NOT NULL DEFAULT 'publicada' AFTER autor_id,
  ADD COLUMN enviado_em DATETIME NULL AFTER status,
  ADD COLUMN revisor_id INT NULL AFTER enviado_em,
  ADD COLUMN revisado_em DATETIME NULL AFTER revisor_id,
  ADD COLUMN motivo_recusa VARCHAR(500) NULL AFTER revisado_em,
  ADD KEY ix_questoes_status (status),
  ADD KEY ix_questoes_autor (autor_id),
  ADD CONSTRAINT fk_questoes_autor FOREIGN KEY (autor_id) REFERENCES alunos(id),
  ADD CONSTRAINT fk_questoes_revisor FOREIGN KEY (revisor_id) REFERENCES alunos(id);


-- ==========================================================
-- REVERSÃO (rodar só para desfazer esta migration)
-- Apaga as questões que ainda não foram publicadas (rascunho, em revisão, recusada).
-- ==========================================================
-- DELETE FROM questoes WHERE status <> 'publicada';
-- ALTER TABLE questoes
--   DROP FOREIGN KEY fk_questoes_autor,
--   DROP FOREIGN KEY fk_questoes_revisor,
--   DROP KEY ix_questoes_status,
--   DROP KEY ix_questoes_autor,
--   DROP COLUMN motivo_recusa,
--   DROP COLUMN revisado_em,
--   DROP COLUMN revisor_id,
--   DROP COLUMN enviado_em,
--   DROP COLUMN status,
--   DROP COLUMN autor_id;
-- UPDATE alunos SET perfil = 'aluno' WHERE perfil = 'professor';
-- ALTER TABLE alunos MODIFY perfil ENUM('aluno','admin') NOT NULL DEFAULT 'aluno';
