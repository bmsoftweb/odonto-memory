/**
 * Converte provas em PDF (prova + gabarito) em JSONs de importação, usando o Gemini para separar as questões.
 * Fica só com as questões de odontologia e saúde coletiva/SUS (pula português, matemática, informática, legislação geral),
 * as anuladas e as que dependem de figura. A alternativa correta vem do gabarito, nunca da IA.
 * Uso: npx tsx scripts/extrair-prova.ts <pasta com *-prova.pdf e *-gabarito.pdf|.txt> <pasta de saída> [concurso|residencia]
 * PDF escaneado vai direto para a IA (lê a imagem). Prova sem arquivo de gabarito é pulada: sem ele a IA inventa as respostas.
 * Depois de converter, conferir com scripts/conferir-gabaritos.ts (a releitura só do gabarito pega erros de transcrição).
 * Pula as provas que já têm JSON na saída (dá para parar e rodar de novo).
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createHash } from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const [dirPdf, dirOut, origem = 'concurso'] = process.argv.slice(2);
const NIVEL = origem === 'residencia' ? 'Residência' : 'Concurso';
if (!dirPdf || !dirOut) throw new Error('uso: extrair-prova.ts <pasta pdf> <pasta saída>');
fs.mkdirSync(dirOut, { recursive: true });
const ia = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const MODELO = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
const PARALELO = 6;
// Grafia oficial das bancas mais comuns (o resto vai em maiúsculas, como vem no nome do arquivo)
const BANCAS: Record<string, string> = { cespe: 'Cespe', cebraspe: 'Cebraspe', 'instituto-aocp': 'Instituto AOCP', funcab: 'Funcab',
  consulplan: 'Consulplan', fundatec: 'Fundatec', objetiva: 'Objetiva', 'fundacao-cesgranrio': 'Cesgranrio', idecan: 'Idecan', quadrix: 'Quadrix' };
const DISC = ['anat', 'cir', 'dent', 'endo', 'esto', 'farm', 'ocl', 'orto', 'ped', 'perio', 'prot', 'rad', 'sc'];

const texto = (f: string) => {
  try { return execFileSync('pdftotext', ['-layout', '-enc', 'UTF-8', f, '-'], { maxBuffer: 1 << 26 }).toString(); }
  catch { return ''; }
};

/** slug "vunesp-2013-prefeitura-de-poa-sp-cirurgiao-dentista-protesista" → banca, ano, resto */
function doSlug(s: string) {
  const limpo = s.replace(/^\d+-/, '');
  const m = limpo.match(/^(.+?)-((?:19|20)\d{2})-(.+)$/);
  if (m && !m[1].startsWith('prova-')) return { banca: m[1], ano: +m[2], resto: m[3] };
  // "prova-odontologo-prefeitura-de-jaru-ro-2019(-2)": sem banca no nome (fica a que a IA leu na prova), ano no fim
  const a = limpo.match(/-((?:19|20)\d{2})(?:-\d+)?$/);
  return { banca: '', ano: a ? +a[1] : null, resto: limpo };
}

const ESQUEMA = {
  type: Type.OBJECT,
  properties: {
    banca: { type: Type.STRING, description: 'Banca organizadora, grafia oficial (ex.: VUNESP, FGV, Cebraspe, Instituto AOCP)' },
    instituicao: { type: Type.STRING, description: 'Órgão do concurso (ex.: Prefeitura de Poá-SP, EBSERH, Marinha do Brasil)' },
    cargo: { type: Type.STRING, description: 'Cargo, ex.: Cirurgião-Dentista - Protesista' },
    questoes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          numero: { type: Type.INTEGER },
          disc: { type: Type.STRING, enum: DISC },
          assunto: { type: Type.STRING, description: 'Assunto curto (2 a 5 palavras)' },
          dif: { type: Type.INTEGER, description: '1 fácil, 2 média, 3 difícil' },
          enunciado: { type: Type.STRING },
          alts: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Texto das alternativas, sem a letra' },
          gabarito: { type: Type.STRING, description: 'Letra do gabarito OFICIAL para este cargo (A-E), ou "X" se anulada/sem gabarito' },
          resposta: { type: Type.STRING, description: 'A SUA resposta (A-E) resolvendo a questão, sem olhar o gabarito' },
        },
        required: ['numero', 'disc', 'assunto', 'dif', 'enunciado', 'alts', 'gabarito', 'resposta'],
      },
    },
  },
  required: ['banca', 'instituicao', 'cargo', 'questoes'],
};

const INSTR = `Você recebe o texto extraído do PDF de uma prova de concurso/seleção de cirurgião-dentista e o texto do gabarito oficial.
Extraia SOMENTE as questões de múltipla escolha de odontologia ou de saúde coletiva/SUS/epidemiologia/bioética odontológica (disc "sc").
NÃO inclua: português, matemática, raciocínio lógico, informática, conhecimentos gerais/atualidades, legislação municipal/estatuto do servidor,
questões que dependam de figura/imagem/radiografia que não está no texto, e questões de "certo ou errado".
Copie enunciado e alternativas fielmente (corrija só hifenização e quebras de linha do PDF; não reescreva). Remova a letra "A)", "(B)" etc. das alternativas.
O gabarito pode listar vários cargos/tipos de prova: use o do cargo de dentista e do tipo de caderno desta prova. Se não achar com segurança, use "X".
disc: anat=anatomia/escultura/histologia/fisiologia, cir=cirurgia BMF, dent=dentística/materiais, endo, esto=estomatologia/patologia/semiologia,
farm=farmacologia/anestesia/emergências, ocl=oclusão/DTM, orto, ped=odontopediatria, perio, prot=prótese/implante, rad=radiologia, sc=saúde coletiva/SUS/ética/biossegurança.`;

type Parte = { text: string } | { inlineData: { mimeType: string; data: string } };
const pdf = (f: string): Parte => ({ inlineData: { mimeType: 'application/pdf', data: fs.readFileSync(f).toString('base64') } });

async function extrair(partes: Parte[]) {
  const r = await ia.models.generateContent({
    model: MODELO,
    contents: [{ role: 'user', parts: [{ text: INSTR }, ...partes] }],
    // Sem raciocínio longo: extrair e copiar não precisa, e os tokens de raciocínio são cobrados como saída
    config: { responseMimeType: 'application/json', responseSchema: ESQUEMA, temperature: 0, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } },
  });
  const u = r.usageMetadata;
  tokens.ent += u?.promptTokenCount || 0; tokens.sai += (u?.candidatesTokenCount || 0) + (u?.thoughtsTokenCount || 0);
  return JSON.parse(r.text!);
}

/**
 * Texto só quando ele é legível; senão vai o próprio PDF (a IA lê a imagem). Há PDFs com muito texto e tudo embaralhado pela fonte:
 * com eles a IA inventava as questões. Português legível tem ~25% de palavras de ligação; embaralhado, perto de 0.
 */
const LIGACAO = new Set('de da do que os as em um uma para com no na se por ou dos das ao'.split(' '));
function legivel(t: string) {
  const p = t.toLowerCase().match(/[\p{L}\d]+/gu) || [];
  return t.replace(/\s/g, '').length >= 2000 && p.filter((x) => LIGACAO.has(x)).length / p.length >= 0.12;
}
function montarPartes(dir: string, slug: string): Parte[] {
  const fp = path.join(dir, `${slug}-prova.pdf`), fg = path.join(dir, `${slug}-gabarito.pdf`), fgt = path.join(dir, `${slug}-gabarito.txt`);
  const tp = texto(fp);
  return [
    { text: '=== PROVA ===' }, legivel(tp) ? { text: tp.slice(0, 180000) } : pdf(fp),
    // Gabarito em PDF vai sempre como PDF: no texto extraído a tabela desalinha (célula "ANULADA" empurra as letras)
    { text: '=== GABARITO ===' }, fs.existsSync(fgt) ? { text: fs.readFileSync(fgt, 'utf8').slice(0, 30000) } : pdf(fg),
  ];
}

const provas = fs.readdirSync(dirPdf).filter((f) => f.endsWith('-prova.pdf'));
const temGabarito = (f: string) => ['.pdf', '.txt'].some((x) => fs.existsSync(path.join(dirPdf, f.replace('-prova.pdf', `-gabarito${x}`))));
const fila = provas.filter((f) => temGabarito(f) && !fs.existsSync(path.join(dirOut, f.replace('-prova.pdf', '.json'))));
console.log(`${fila.length} de ${provas.length} provas a converter (${provas.filter((f) => !temGabarito(f)).length} sem gabarito, puladas)`);
let total = 0, feitas = 0;
const tokens = { ent: 0, sai: 0 };

async function trabalhar() {
  for (let f; (f = fila.shift()); ) {
    const slug = f.replace('-prova.pdf', '');
    const saida = path.join(dirOut, `${slug}.json`);
    try {
      let o: any;
      for (let t = 1; ; t++) {
        try { o = await extrair(montarPartes(dirPdf, slug)); break; }
        catch (e: any) { if (t === 3 || /spending cap|credits are depleted/.test(e.message)) throw e; await new Promise((r) => setTimeout(r, 5000 * t)); }
      }
      const s = doSlug(slug);
      const limpo = slug.replace(/^\d+-/, '');
      const id = `${limpo.slice(0, 28)}-${createHash('sha1').update(limpo).digest('hex').slice(0, 5)}`;
      const validas = o.questoes.filter((q: any) => /^[A-E]$/.test(q.gabarito) && q.alts.length >= 4 && q.alts.length <= 5
        && 'ABCDE'.indexOf(q.gabarito) < q.alts.length && DISC.includes(q.disc));
      // Se a IA discorda do gabarito em boa parte da prova, o gabarito provavelmente é de outro cargo/caderno: descarta a prova
      const acordo = validas.length ? validas.filter((q: any) => q.resposta === q.gabarito).length / validas.length : 0;
      if (validas.length >= 5 && acordo < 0.6) {
        fs.writeFileSync(saida, JSON.stringify({ questoes: [], aviso: `gabarito suspeito (IA concorda em ${Math.round(acordo * 100)}%)` }));
        console.log(`${++feitas}. ${slug}: DESCARTADA, acordo ${Math.round(acordo * 100)}%`);
        continue;
      }
      const questoes = validas
        .map((q: any) => ({
          id: `${id}-${String(q.numero).padStart(2, '0')}`,
          disc: q.disc, assunto: q.assunto, nivel: NIVEL, dif: [1, 2, 3].includes(q.dif) ? q.dif : 2,
          fonte: { origem, banca: BANCAS[s.banca] || s.banca.replace(/-/g, ' ').toUpperCase() || o.banca, instituicao: o.instituicao, ano: s.ano, cargo: o.cargo, numero: q.numero },
          enunciado: q.enunciado, alts: q.alts, correta: 'ABCDE'.indexOf(q.gabarito),
        }));
      fs.writeFileSync(saida, JSON.stringify({ questoes }, null, 1));
      total += questoes.length;
      console.log(`${++feitas}. ${slug}: ${questoes.length} (de ${o.questoes.length}), acordo ${Math.round(acordo * 100)}%`);
    } catch (e: any) {
      console.error(`FALHOU ${slug}: ${e.message.slice(0, 160)}`);
      if (/spending cap|credits are depleted/.test(e.message)) fila.length = 0; // limite de gasto: para tudo
    }
  }
}
await Promise.all(Array.from({ length: PARALELO }, trabalhar));
console.log(`fim: ${total} questões em ${feitas} provas; tokens: ${(tokens.ent / 1e6).toFixed(2)} M entrada, ${(tokens.sai / 1e6).toFixed(2)} M saída`);
