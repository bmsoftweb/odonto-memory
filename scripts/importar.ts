// Importa arquivos JSON de conteúdo direto no banco do .env.
// Uso: npx tsx scripts/importar.ts arquivo1.json arquivo2.json ...
import 'dotenv/config';
import fs from 'fs';
import { importarConteudo } from '../server/conteudo.js';
import { pool } from '../server/db.js';

for (const a of process.argv.slice(2)) {
  const r = await importarConteudo(JSON.parse(fs.readFileSync(a, 'utf8')));
  console.log(a.split(/[\\/]/).pop(), r.importado.questoes, 'questões', r.avisos.length ? r.avisos : '');
}
const [s] = await pool.query<any[]>('SELECT origem, status, COUNT(*) n FROM questoes GROUP BY origem, status');
console.table(s);
await pool.end();
