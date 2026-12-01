import 'dotenv/config';
import mysql from 'mysql2/promise';

// Credenciais só pelo ambiente (.env): nunca no código, que vai para o GitHub
for (const nome of ['MYSQL_HOST', 'MYSQL_USER', 'MYSQL_PASSWORD', 'MYSQL_DATABASE']) {
  if (!process.env[nome]) throw new Error(`${nome} não definido no .env.`);
}

export const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: Number(process.env.MYSQL_POOL) || 10,
  connectTimeout: 20000,
  // Abrir conexão com o servidor remoto é caro: mantém as abertas vivas e reaproveita
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  dateStrings: true,
  charset: 'utf8mb4',
});

// Horário de Brasília em NOW(), CURDATE() e DEFAULT CURRENT_TIMESTAMP, qualquer que seja o fuso do MySQL
pool.pool.on('connection', (conn: any) => {
  conn.query("SET time_zone = '-03:00'");
});

/** JSON gravado em coluna TEXT; devolve `padrao` se vazio ou inválido */
export function lerJson<T>(texto: unknown, padrao: T): T {
  if (texto === null || texto === undefined || texto === '') return padrao;
  if (typeof texto !== 'string') return texto as T;
  try {
    return JSON.parse(texto) as T;
  } catch {
    return padrao;
  }
}
