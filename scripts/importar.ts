// Importa arquivos JSON de conteúdo direto no banco do .env.
// Uso: npx tsx scripts/importar.ts [--publicar] arquivo1.json arquivo2.json ...
// --publicar: as questões destes arquivos já entram publicadas (sem passar pela fila de revisão).
// Se existir arquivo1.en.json ([[texto pt, texto en], ...]), grava esses pares como tradução em inglês (questões vindas do inglês).
import 'dotenv/config';
import fs from 'fs';
import { importarConteudo } from '../server/conteudo.js';
import { pool } from '../server/db.js';
import { gravarTraducoes } from '../server/traducao.js';

const args = process.argv.slice(2);
const publicar = args.includes('--publicar');
for (const a of args.filter((a) => a !== '--publicar' && !a.endsWith('.en.json'))) {
  const dados = JSON.parse(fs.readFileSync(a, 'utf8'));
  const r = await importarConteudo(dados);
  const ids = (dados.questoes || []).map((q: any) => String(q.id).slice(0, 40));
  if (publicar && ids.length) {
    await pool.query(`UPDATE questoes SET status = 'publicada', revisado_em = NOW() WHERE status = 'em_revisao' AND id IN (?)`, [ids]);
  }
  console.log(a.split(/[\\/]/).pop(), r.importado.questoes, 'questões', r.avisos.length ? r.avisos : '');
  const en = a.replace(/\.json$/, '.en.json');
  if (fs.existsSync(en)) await gravarTraducoes(JSON.parse(fs.readFileSync(en, 'utf8')), 'en');
}
const [s] = await pool.query<any[]>('SELECT origem, status, COUNT(*) n FROM questoes GROUP BY origem, status');
console.table(s);
await pool.end();
