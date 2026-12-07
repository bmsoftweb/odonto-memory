/**
 * Aplica correções de gabarito no banco e nos JSONs de importação.
 * Uso: npx tsx scripts/corrigir-gabarito.ts correcoes.json
 * correcoes.json: [{ "json": "caminho da prova.json", "numero": 21, "letra": "E" }, ...]
 * letra "X" = anulada ou sem gabarito: volta para "em_revisao" (sai do ar, não apaga) e sai de `questoes` no JSON (vai para `retiradas`).
 * Letra A-E em questão que está em `retiradas`: volta para `questoes` e é publicada de novo com essa resposta.
 * Sem "numero": vale para a prova inteira (só com "X"). Antes de mexer, grava o estado anterior em <correcoes>.antes.json.
 */
import 'dotenv/config';
import fs from 'fs';
import { pool } from '../server/db.js';

const arq = process.argv[2];
const lista: { json: string; numero?: number; letra: string }[] = JSON.parse(fs.readFileSync(arq, 'utf8'));
const provas = new Map<string, any>();
const mudar = new Map<string, number | null>(); // id → nova correta, ou null = tirar do ar
for (const c of lista) {
  if (!provas.has(c.json)) provas.set(c.json, JSON.parse(fs.readFileSync(c.json, 'utf8')));
  const p = provas.get(c.json);
  const qs = [...p.questoes, ...(c.numero === undefined ? [] : p.retiradas || [])].filter((q: any) => c.numero === undefined || q.fonte.numero === c.numero);
  if (!qs.length || (c.numero !== undefined && qs.length > 1) || (c.numero === undefined && c.letra !== 'X')) throw new Error(`correção inválida: ${JSON.stringify(c)}`);
  for (const q of qs) {
    const nova = c.letra === 'X' ? null : 'ABCDE'.indexOf(c.letra);
    if (nova !== null && (nova < 0 || nova >= q.alts.length)) throw new Error(`letra inválida: ${JSON.stringify(c)}`);
    mudar.set(String(q.id).slice(0, 40), nova);
    if (nova === null) { if (p.retiradas?.includes(q)) throw new Error(`já retirada: ${JSON.stringify(c)}`); (p.retiradas ||= []).push(q); p.questoes = p.questoes.filter((x: any) => x !== q); }
    else {
      q.correta = nova;
      if (p.retiradas?.includes(q)) { p.retiradas = p.retiradas.filter((x: any) => x !== q); p.questoes.push(q); p.questoes.sort((a: any, b: any) => a.fonte.numero - b.fonte.numero); }
    }
  }
}
const ids = [...mudar.keys()];
const [antes] = await pool.query<any[]>('SELECT id, correta, status FROM questoes WHERE id IN (?)', [ids]);
if (antes.length !== ids.length) throw new Error(`${ids.length - antes.length} questões não estão no banco: nada foi alterado`);
const [[r]] = await pool.query<any[]>('SELECT COUNT(*) n FROM respostas WHERE questao_id IN (?)', [ids]);
fs.writeFileSync(arq.replace(/\.json$/, '.antes.json'), JSON.stringify(antes), { flag: 'wx' });

const conn = await pool.getConnection();
try {
  await conn.beginTransaction();
  for (const [id, nova] of mudar) {
    if (nova === null) await conn.query(`UPDATE questoes SET status = 'em_revisao' WHERE id = ?`, [id]);
    else await conn.query("UPDATE questoes SET correta = ?, status = 'publicada' WHERE id = ?", [nova, id]);
  }
  await conn.commit();
} catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
for (const [f, p] of provas) fs.writeFileSync(f, JSON.stringify(p, null, 1));
const fora = [...mudar.values()].filter((v) => v === null).length;
console.log(`${fora} tiradas do ar, ${ids.length - fora} corrigidas ou devolvidas ao ar; respostas de alunos já dadas nelas: ${r.n}`);
await pool.end();
