// Baixa as questões do ENEM (api.enem.dev) e grava um JSON de importação por ano em ../questoes-enem/.
// Uso: node scripts/baixar-enem.mjs [anoIni] [anoFim]
import fs from 'fs';

const [ini = 2010, fim = 2023] = process.argv.slice(2).map(Number);
const DISC = {
  'ciencias-natureza': ['enem-nat', 'Ciências da Natureza'],
  'ciencias-humanas': ['enem-hum', 'Ciências Humanas'],
  linguagens: ['enem-ling', 'Linguagens'],
  matematica: ['enem-mat', 'Matemática'],
};
const disciplinas = [
  { id: 'enem-nat', nome: 'ENEM · Ciências da Natureza', cor: '#2e8b57', ordem: 20 },
  { id: 'enem-hum', nome: 'ENEM · Ciências Humanas', cor: '#b7791f', ordem: 21 },
  { id: 'enem-ling', nome: 'ENEM · Linguagens', cor: '#2f80ed', ordem: 22 },
  { id: 'enem-mat', nome: 'ENEM · Matemática', cor: '#c0392b', ordem: 23 },
];
const L = 'ABCDE';
const img = (u) => `![](${u})`;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let t = 1; ; t++) {
    const r = await fetch(url);
    if (r.ok) return r.json();
    if (t >= 5) throw new Error(`${r.status} em ${url}`);
    await pausa(2000 * t); // ponytail: back-off simples para o rate limit da API
  }
}

const dir = new URL('../../questoes-enem/', import.meta.url);
fs.mkdirSync(dir, { recursive: true });

for (let ano = ini; ano <= fim; ano++) {
  const brutas = [];
  for (let off = 0; ; off += 50) {
    const r = await get(`https://api.enem.dev/v1/exams/${ano}/questions?limit=50&offset=${off}`);
    brutas.push(...r.questions);
    if (!r.metadata.hasMore) break;
    await pausa(300);
  }
  const questoes = [], fora = [], vistas = new Set();
  for (const q of brutas) {
    // A paginação da API repete a questão da borda (50, 100, 150...)
    const chave = q.index + '|' + q.language;
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    const correta = L.indexOf(q.correctAlternative);
    const [disc, area] = DISC[q.discipline] || [];
    const alts = q.alternatives.map((a) => [a.text, a.file && img(a.file)].filter(Boolean).join('\n'));
    if (!disc || correta < 0 || alts.length !== 5 || alts.some((a) => !a.trim())) { fora.push(q.index + (q.language ? '-' + q.language : '')); continue; }
    questoes.push({
      id: `enem-${ano}-${q.index}${q.language ? '-' + q.language.slice(0, 3) : ''}`,
      disc,
      assunto: q.language ? `Língua estrangeira (${q.language === 'ingles' ? 'Inglês' : 'Espanhol'})` : area,
      nivel: 'Vestibular',
      dif: 2,
      fonte: { origem: 'vestibular', banca: 'INEP', instituicao: 'ENEM', ano, cargo: area, numero: q.index },
      enunciado: [q.context, q.alternativesIntroduction].filter((s) => s && s.trim()).join('\n\n'),
      alts,
      correta,
    });
  }
  fs.writeFileSync(new URL(`enem-${ano}.json`, dir), JSON.stringify({ disciplinas, questoes }, null, 1));
  console.log(ano, questoes.length, 'questões', fora.length ? `| fora (anulada/sem gabarito): ${fora.join(', ')}` : '');
}
