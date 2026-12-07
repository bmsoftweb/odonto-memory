/**
 * Traduz para português as questões de odontologia do MedMCQA (Apache-2.0, provas AIIMS/NEET-PG da Índia) e gera JSONs de importação.
 * O Gemini também descarta as questões que dependem de imagem, as com gabarito duvidoso e as que só fazem sentido na Índia.
 * Explicação reescrita com palavras próprias (o "exp" do dataset costuma copiar trechos de livros).
 * O inglês original do enunciado e das alternativas vai em <saída>/lote-NNN.en.json, para gravar como tradução "en" depois de importar.
 * Cada chamada (20 questões) fica salva em <saída>/cache assim que volta: parar e rodar de novo não paga de novo o que já foi feito.
 * Uso: npx tsx scripts/traduzir-medmcqa.ts <medmcqa-dental.json> <pasta de saída>
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const [arq, dirOut] = process.argv.slice(2);
fs.mkdirSync(dirOut, { recursive: true });
const ia = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const MODELO = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
const LOTE = 20, PARALELO = 6, POR_ARQUIVO = 500;
const DISC = ['anat', 'cir', 'dent', 'endo', 'esto', 'farm', 'ocl', 'orto', 'ped', 'perio', 'prot', 'rad', 'sc'];

const ESQUEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      n: { type: Type.INTEGER, description: 'número do item recebido' },
      valida: { type: Type.BOOLEAN, description: 'false se depende de imagem, se o gabarito informado parece errado, se é ambígua ou só faz sentido na Índia' },
      disc: { type: Type.STRING, enum: DISC },
      assunto: { type: Type.STRING, description: 'assunto curto em português (2 a 5 palavras)' },
      dif: { type: Type.INTEGER, description: '1 fácil, 2 média, 3 difícil' },
      enunciado: { type: Type.STRING },
      alts: { type: Type.ARRAY, items: { type: Type.STRING } },
      explicacao: { type: Type.STRING, description: 'por que o gabarito está certo, 1 a 3 frases com palavras próprias' },
    },
    required: ['n', 'valida', 'disc', 'assunto', 'dif', 'enunciado', 'alts', 'explicacao'],
  },
};

const INSTR = `Traduza para o português do Brasil estas questões de odontologia (provas de pós-graduação da Índia), com a terminologia usada no Brasil
(ex.: "dentística", "cimento de ionômero de vidro", "canal radicular"). Mantenha as 4 alternativas na MESMA ordem, sem letras.
Remova marcas como "(AIPG 2009)" do enunciado. Não traduza nomes próprios, siglas de classificação ou nomes de técnicas consagradas em inglês.
Para cada item: valida=false se a questão depende de figura/imagem, se o GABARITO informado lhe parece errado, se é ambígua, ou se trata de lei/programa só da Índia.
explicacao: escreva com suas palavras por que o gabarito está certo (não copie a explicação de referência, que é só apoio).
disc: anat=anatomia/histologia/fisiologia/bioquímica, cir=cirurgia BMF, dent=dentística/materiais, endo, esto=estomatologia/patologia/microbiologia,
farm=farmacologia/anestesia, ocl=oclusão/DTM, orto, ped=odontopediatria, perio, prot=prótese/implante, rad=radiologia, sc=saúde coletiva/epidemiologia/ética.`;

const todas: any[] = JSON.parse(fs.readFileSync(arq, 'utf8'))
  .filter((r: any) => r.cop >= 0 && r.cop <= 3 && [r.opa, r.opb, r.opc, r.opd].every((o) => o && String(o).trim()));
const idDe = (r: any) => `medmcqa-${r.id.replace(/-/g, '').slice(0, 12)}`;

const dirCache = path.join(dirOut, 'cache');
fs.mkdirSync(dirCache, { recursive: true });
const tokens = { ent: 0, sai: 0 };

async function chamar(itens: any[]) {
  const entrada = itens.map((r, n) => ({ n, pergunta: r.question, alternativas: [r.opa, r.opb, r.opc, r.opd], gabarito: 'ABCD'[r.cop], referencia: (r.exp || '').slice(0, 1200) }));
  for (let t = 1; ; t++) {
    try {
      const r = await ia.models.generateContent({
        model: MODELO, contents: `${INSTR}

${JSON.stringify(entrada)}`,
        config: { responseMimeType: 'application/json', responseSchema: ESQUEMA, temperature: 0, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
      });
      const u = r.usageMetadata;
      tokens.ent += u?.promptTokenCount || 0; tokens.sai += (u?.candidatesTokenCount || 0) + (u?.thoughtsTokenCount || 0);
      return JSON.parse(r.text!) as any[];
    } catch (e: any) {
      if (t === 3 || /spending cap|credits are depleted/.test(e.message)) throw e;
      await new Promise((s) => setTimeout(s, 5000 * t));
    }
  }
}

// 1) Chamadas que faltam, 20 questões cada, gravadas no cache uma a uma
const lotes: number[] = [];
for (let i = 0; i < todas.length; i += LOTE) if (!fs.existsSync(path.join(dirCache, `${i}.json`))) lotes.push(i);
console.log(`${todas.length} questões, ${lotes.length} chamadas a fazer`);
let feitas = 0, parar = false;
await Promise.all(Array.from({ length: PARALELO }, async () => {
  for (let ini; !parar && (ini = lotes.shift()) !== undefined; ) {
    try {
      fs.writeFileSync(path.join(dirCache, `${ini}.json`), JSON.stringify(await chamar(todas.slice(ini, ini + LOTE))));
      if (++feitas % 25 === 0) console.log(`${feitas} chamadas; tokens ${(tokens.ent / 1e6).toFixed(2)} M entrada, ${(tokens.sai / 1e6).toFixed(2)} M saída`);
    } catch (e: any) {
      console.error(`chamada ${ini} falhou: ${e.message.slice(0, 160)}`);
      if (/spending cap|credits are depleted/.test(e.message)) parar = true; // limite de gasto: para tudo em vez de queimar tentativas
    }
  }
}));
console.log(`chamadas feitas: ${feitas}; tokens ${(tokens.ent / 1e6).toFixed(2)} M entrada, ${(tokens.sai / 1e6).toFixed(2)} M saída`);

// 2) Monta os arquivos de importação (500 questões de entrada por arquivo) só com blocos completos
for (let ini = 0; ini < todas.length; ini += POR_ARQUIVO) {
  const nome = `lote-${String(ini / POR_ARQUIVO).padStart(3, '0')}`;
  const questoes: any[] = [], pares: [string, string][] = [];
  let completo = true;
  for (let l = ini; l < Math.min(ini + POR_ARQUIVO, todas.length); l += LOTE) {
    const c = path.join(dirCache, `${l}.json`);
    if (!fs.existsSync(c)) { completo = false; break; }
    const lote = todas.slice(l, l + LOTE);
    for (const t of JSON.parse(fs.readFileSync(c, 'utf8'))) {
      const r = lote[t.n];
      if (!r || !t.valida || t.alts?.length !== 4 || !DISC.includes(t.disc)) continue;
      questoes.push({
        id: idDe(r), disc: t.disc, assunto: t.assunto, nivel: 'Residência', dif: [1, 2, 3].includes(t.dif) ? t.dif : 2,
        fonte: { origem: 'residencia', banca: 'MedMCQA', instituicao: 'AIIMS / NEET-PG (Índia)', cargo: 'Odontologia' },
        enunciado: t.enunciado, alts: t.alts, correta: r.cop, explicacao: t.explicacao,
      });
      pares.push([t.enunciado, r.question.trim()], ...t.alts.map((a: string, i: number) => [a, String([r.opa, r.opb, r.opc, r.opd][i]).trim()] as [string, string]));
    }
  }
  if (!completo) continue;
  fs.writeFileSync(path.join(dirOut, `${nome}.json`), JSON.stringify({ questoes }, null, 1));
  fs.writeFileSync(path.join(dirOut, `${nome}.en.json`), JSON.stringify(pares));
  console.log(`${nome}: ${questoes.length} válidas`);
}
