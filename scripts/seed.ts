// Carrega o conteúdo inicial (scripts/conteudo-inicial.js) no banco. Pode rodar de novo: atualiza pelo id.
// Uso: npm run db:seed
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { importarConteudo } from '../server/conteudo.js';
import { pool } from '../server/db.js';

const arquivo = path.join(process.cwd(), 'scripts', 'conteudo-inicial.js');
const sandbox: any = { window: {} };
vm.runInNewContext(fs.readFileSync(arquivo, 'utf8'), sandbox);
const c = sandbox.window.CONTEUDO;
c.disciplinas = c.disciplinas.map((d: any, i: number) => ({ ...d, ordem: i }));

const r = await importarConteudo(c);
console.log('Importado:', r.importado);
if (r.avisos.length) console.log('Avisos:\n- ' + r.avisos.join('\n- '));
await pool.end();
