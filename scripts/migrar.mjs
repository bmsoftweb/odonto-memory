// Cria o banco (se não existir) e roda os arquivos sql/*.sql em ordem. Uso: npm run db:migrar
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';

const db = process.env.MYSQL_DATABASE;
if (!process.env.MYSQL_HOST || !db) {
  console.error('Defina MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD e MYSQL_DATABASE no .env.');
  process.exit(1);
}
const conn = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  multipleStatements: true,
});
await conn.query(`CREATE DATABASE IF NOT EXISTS \`${db.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
await conn.query(`USE \`${db.replace(/`/g, '')}\``);
const pasta = path.join(process.cwd(), 'sql');
for (const arq of fs.readdirSync(pasta).filter((f) => f.endsWith('.sql')).sort()) {
  process.stdout.write(`${arq} ... `);
  await conn.query(fs.readFileSync(path.join(pasta, arq), 'utf8'));
  console.log('ok');
}
await conn.end();
console.log(`Banco ${db} pronto.`);
