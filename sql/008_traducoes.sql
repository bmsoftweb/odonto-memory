-- ODONTOmemory 008: tradução do conteúdo de estudo (inglês e espanhol).
-- Cada texto em português (enunciado, alternativa, comentário, card, resumo, pílula, nome de disciplina...) é
-- identificado pelo sha1 do próprio texto: se o texto em português mudar, a tradução antiga deixa de valer sozinha
-- e o app mostra o português até o script de tradução rodar de novo (scripts/traduzir-conteudo.ts).

CREATE TABLE traducoes (
  hash CHAR(40) NOT NULL COMMENT 'sha1 do texto original em português',
  idioma CHAR(2) NOT NULL COMMENT 'en ou es',
  texto MEDIUMTEXT NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (hash, idioma)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================================
-- REVERSÃO
-- ==========================================================
-- DROP TABLE traducoes;
