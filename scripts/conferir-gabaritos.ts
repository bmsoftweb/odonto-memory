/**
 * Segunda leitura dos gabaritos: manda para a IA SÓ o gabarito oficial (sem as questões, para ela não "resolver" a prova)
 * e compara com a resposta gravada no JSON de importação. Não altera nada: grava as divergências em <saida>.json.
 * Uso: npx tsx scripts/conferir-gabaritos.ts <pasta dos pdfs> <pasta dos json> <saida.json>
 * Leituras ficam em <saida>.cache/ (dá para parar e rodar de novo).
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const [dirPdf, dirJson, saida] = process.argv.slice(2);
if (!saida) throw new Error('uso: conferir-gabaritos.ts <pasta pdf> <pasta json> <saida.json>');
const cache = saida.replace(/\.json$/, '.cache');
fs.mkdirSync(cache, { recursive: true });
const ia = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

const ESQUEMA = {
  type: Type.OBJECT,
  properties: {
    cargo: { type: Type.STRING, description: 'Título exato da coluna/seção do gabarito usada (cargo e tipo de caderno), ou "" se não achou' },
    certeza: { type: Type.BOOLEAN, description: 'true só se a coluna/seção é sem dúvida a deste cargo e caderno' },
    respostas: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { n: { type: Type.INTEGER }, letra: { type: Type.STRING, description: 'A-E; X se anulada; ? se ilegível ou ausente' } }, required: ['n', 'letra'] } },
  },
  required: ['cargo', 'certeza', 'respostas'],
};

const capa = (f: string) => {
  try { return execFileSync('pdftotext', ['-l', '1', '-layout', '-enc', 'UTF-8', f, '-'], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString().replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').slice(0, 1200); }
  catch { return ''; }
};

const fila = fs.readdirSync(dirJson).filter((f) => f.endsWith('.json'));
const tokens = { ent: 0, sai: 0 };
const res: any[] = [];
let conferidas = 0, parou = false;

async function ler(slug: string, qs: any[]) {
  const fc = path.join(cache, `${slug}.json`);
  if (fs.existsSync(fc)) return JSON.parse(fs.readFileSync(fc, 'utf8'));
  const g = path.join(dirPdf, `${slug}-gabarito`);
  // PDF como imagem: no texto extraído as colunas e as anuladas saem desalinhadas
  const parte = fs.existsSync(`${g}.txt`) ? { text: fs.readFileSync(`${g}.txt`, 'utf8') }
    : { inlineData: { mimeType: 'application/pdf', data: fs.readFileSync(`${g}.pdf`).toString('base64') } };
  const pedido = `Transcreva o gabarito oficial anexo para UMA prova. Só leia o documento, não deduza respostas.
Arquivo da prova: ${slug}
Cargo: ${qs[0].fonte.cargo} | Órgão: ${qs[0].fonte.instituicao} | Ano: ${qs[0].fonte.ano}
Início do caderno (para saber cargo, código e tipo/cor):
"""${capa(path.join(dirPdf, `${slug}-prova.pdf`))}"""
Números pedidos: ${qs.map((q) => q.fonte.numero).join(', ')}
Se houver gabarito preliminar e definitivo, use o definitivo. Anulada = X. Leia linha por linha, sem pular números.`;
  for (let t = 1; ; t++) {
    try {
      const r = await ia.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
        contents: [{ role: 'user', parts: [parte, { text: pedido }] }],
        config: { responseMimeType: 'application/json', responseSchema: ESQUEMA, temperature: 0, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
      });
      const u = r.usageMetadata;
      tokens.ent += u?.promptTokenCount || 0; tokens.sai += (u?.candidatesTokenCount || 0) + (u?.thoughtsTokenCount || 0);
      const o = JSON.parse(r.text!);
      fs.writeFileSync(fc, JSON.stringify(o));
      return o;
    } catch (e: any) {
      if (t === 4 || /spending cap|credits are depleted/.test(e.message)) throw e;
      await new Promise((ok) => setTimeout(ok, 5000 * t));
    }
  }
}

async function trabalhar() {
  for (let f; !parou && (f = fila.shift()); ) {
    const slug = f.replace('.json', '');
    const json = path.join(dirJson, f).replace(/\\/g, '/');
    const qs = JSON.parse(fs.readFileSync(json, 'utf8')).questoes;
    if (!qs.length) continue;
    if (!['.pdf', '.txt'].some((x) => fs.existsSync(path.join(dirPdf, `${slug}-gabarito${x}`)))) { res.push({ json, erro: 'sem gabarito', total: qs.length }); continue; }
    try {
      const o = await ler(slug, qs);
      const lido = new Map<number, string>(o.respostas.map((r: any) => [r.n, String(r.letra).trim().toUpperCase()]));
      const diverge = qs.map((q: any) => ({ numero: q.fonte.numero, gravada: 'ABCDE'[q.correta], lida: lido.get(q.fonte.numero) ?? '?' })).filter((d: any) => d.gravada !== d.lida);
      conferidas += qs.length;
      if (diverge.length || !o.certeza) res.push({ json, cargo: qs[0].fonte.cargo, coluna: o.cargo, certeza: o.certeza, total: qs.length, diverge });
    } catch (e: any) {
      console.error(`FALHOU ${slug}: ${e.message.slice(0, 140)}`);
      res.push({ json, erro: e.message.slice(0, 140), total: qs.length });
      if (/spending cap|credits are depleted/.test(e.message)) parou = true;
    }
  }
}
await Promise.all(Array.from({ length: 6 }, trabalhar));
res.sort((a, b) => (b.diverge?.length || 0) - (a.diverge?.length || 0));
fs.writeFileSync(saida, JSON.stringify(res, null, 1));
const n = res.reduce((s, r) => s + (r.diverge?.length || 0), 0);
console.log(`${parou ? 'PAROU (sem crédito); ' : ''}${conferidas} questões conferidas, ${n} divergem em ${res.filter((r) => r.diverge?.length).length} provas; ${res.filter((r) => r.certeza === false).length} provas sem certeza da coluna; ${res.filter((r) => r.erro).length} com erro; tokens: ${(tokens.ent / 1e6).toFixed(2)} M entrada, ${(tokens.sai / 1e6).toFixed(2)} M saída`);
