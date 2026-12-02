-- ODONTOmemory: estrutura do banco (MySQL 8.x / MariaDB 10.6+)
-- Crie antes o banco:  CREATE DATABASE esmalte CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- JSON fica em colunas TEXT (o código faz JSON.parse) para funcionar igual em MySQL e MariaDB.

CREATE TABLE IF NOT EXISTS alunos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL,
  senha_hash VARCHAR(100) NOT NULL,
  perfil ENUM('aluno','admin') NOT NULL DEFAULT 'aluno',
  objetivo VARCHAR(40) NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  email_confirmado TINYINT(1) NOT NULL DEFAULT 0,
  token_confirmacao VARCHAR(64) NULL,
  token_reset VARCHAR(64) NULL,
  token_reset_expira DATETIME NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimo_acesso DATETIME NULL,
  UNIQUE KEY uk_alunos_email (email),
  KEY ix_alunos_token_conf (token_confirmacao),
  KEY ix_alunos_token_reset (token_reset)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Progresso de cada aluno (flashcards, cadernos, cronograma, atividade diária...) em um JSON único
CREATE TABLE IF NOT EXISTS alunos_estado (
  aluno_id INT PRIMARY KEY,
  estado MEDIUMTEXT NOT NULL,
  versao BIGINT NOT NULL DEFAULT 0,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_estado_aluno FOREIGN KEY (aluno_id) REFERENCES alunos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS disciplinas (
  id VARCHAR(20) PRIMARY KEY,
  nome VARCHAR(80) NOT NULL,
  cor VARCHAR(9) NOT NULL DEFAULT '#5b6f70',
  ordem INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS questoes (
  id VARCHAR(40) PRIMARY KEY,
  disciplina_id VARCHAR(20) NOT NULL,
  assunto VARCHAR(120) NOT NULL DEFAULT 'Geral',
  nivel VARCHAR(30) NOT NULL DEFAULT 'Graduação',
  dificuldade TINYINT NOT NULL DEFAULT 2,
  enunciado TEXT NOT NULL,
  alternativas TEXT NOT NULL,          -- JSON: ["A", "B", ...]
  correta TINYINT NOT NULL,            -- 0 = A
  comentarios TEXT NULL,               -- JSON: um comentário por alternativa
  explicacao TEXT NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_questoes_disc (disciplina_id),
  CONSTRAINT fk_questoes_disc FOREIGN KEY (disciplina_id) REFERENCES disciplinas(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Respostas (uma linha por tentativa): alimenta o percentual real por alternativa
CREATE TABLE IF NOT EXISTS respostas (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  aluno_id INT NOT NULL,
  questao_id VARCHAR(40) NOT NULL,
  alternativa TINYINT NOT NULL,
  acertou TINYINT(1) NOT NULL,
  primeira TINYINT(1) NOT NULL DEFAULT 0,  -- 1 = primeira tentativa do aluno nesta questão
  origem ENUM('banco','simulado') NOT NULL DEFAULT 'banco',
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_resp_questao (questao_id, primeira),
  KEY ix_resp_aluno (aluno_id, questao_id),
  CONSTRAINT fk_resp_aluno FOREIGN KEY (aluno_id) REFERENCES alunos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS decks (
  id VARCHAR(40) PRIMARY KEY,
  disciplina_id VARCHAR(20) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  ordem INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_decks_disc FOREIGN KEY (disciplina_id) REFERENCES disciplinas(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cards (
  id INT AUTO_INCREMENT PRIMARY KEY,
  deck_id VARCHAR(40) NOT NULL,
  frente TEXT NOT NULL,
  verso TEXT NOT NULL,
  ordem INT NOT NULL DEFAULT 0,
  KEY ix_cards_deck (deck_id, ordem),
  CONSTRAINT fk_cards_deck FOREIGN KEY (deck_id) REFERENCES decks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resumos (
  id VARCHAR(40) PRIMARY KEY,
  disciplina_id VARCHAR(20) NOT NULL,
  titulo VARCHAR(160) NOT NULL,
  minutos INT NOT NULL DEFAULT 5,
  intro TEXT NULL,
  secoes MEDIUMTEXT NOT NULL,          -- JSON: [{t, p?, lista?, tabela?{cab, linhas}}]
  macetes TEXT NULL,                   -- JSON: ["..."]
  questoes TEXT NULL,                  -- JSON: ids das questões do tema
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  ordem INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_resumos_disc FOREIGN KEY (disciplina_id) REFERENCES disciplinas(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pilulas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  disciplina_id VARCHAR(20) NOT NULL,
  titulo VARCHAR(120) NOT NULL,
  texto TEXT NOT NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  ordem INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_pilulas_disc FOREIGN KEY (disciplina_id) REFERENCES disciplinas(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Uso diário da IA por aluno (limite em IA_LIMITE_DIA)
CREATE TABLE IF NOT EXISTS ia_uso (
  aluno_id INT NOT NULL,
  dia DATE NOT NULL,
  chamadas INT NOT NULL DEFAULT 0,
  PRIMARY KEY (aluno_id, dia),
  CONSTRAINT fk_ia_aluno FOREIGN KEY (aluno_id) REFERENCES alunos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
