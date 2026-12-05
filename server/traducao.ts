import crypto from 'crypto';
import type { Request } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { pool } from './db.js';

/**
 * Idiomas do app e tradução do conteúdo de estudo.
 * O texto original é sempre o português; a tradução fica na tabela `traducoes`, indexada pelo sha1 do texto em português.
 * Se o português mudar, o hash muda e o app volta a mostrar o português até o texto ser traduzido de novo.
 */
export const IDIOMAS = ['pt', 'en', 'es'] as const;
export type Idioma = (typeof IDIOMAS)[number];
export const NOME_IDIOMA: Record<Idioma, string> = { pt: 'português do Brasil', en: 'English (US)', es: 'español' };

export const idiomaDe = (v: unknown): Idioma => {
  const s = String(v || '').slice(0, 2).toLowerCase();
  return (IDIOMAS as readonly string[]).includes(s) ? (s as Idioma) : 'pt';
};
/** Idioma pedido pelo front (cabeçalho X-Idioma) */
export const idiomaReq = (req: Request) => idiomaDe(req.header('x-idioma'));

export const hashTexto = (s: string) => crypto.createHash('sha1').update(s).digest('hex');

/** Aplica f a cada texto (string não vazia) de um valor: string, lista ou objeto (as chaves ficam como estão) */
export function mapear(v: any, f: (s: string) => string): any {
  if (typeof v === 'string') return v.trim() ? f(v) : v;
  if (Array.isArray(v)) return v.map((x) => mapear(x, f));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapear(x, f)]));
  return v;
}

export function textosDe(v: any): string[] {
  const l: string[] = [];
  mapear(v, (s) => (l.push(s), s));
  return l;
}

export const unidadeQuestao = (q: any) => ({ assunto: q.assunto, enunciado: q.enunciado, alternativas: q.alts, comentarios: q.coment, explicacao: q.explicacao });

/** Partes traduzíveis do conteúdo, cada uma traduzida junto (uma questão inteira, um baralho, um resumo...) para a IA ter contexto */
export function unidades(d: any): any[] {
  return [
    { disciplinas: d.disciplinas.map((x: any) => x.nome) },
    ...d.questoes.map(unidadeQuestao),
    ...d.decks.map((k: any) => ({ baralho: k.nome, cards: k.cards.map((c: any[]) => [c[0], c[1]]) })),
    ...d.resumos.map((r: any) => ({ titulo: r.titulo, intro: r.intro, secoes: r.secoes, macetes: r.macetes })),
    ...d.pilulas.map((p: any) => ({ titulo: p.titulo, texto: p.texto })),
  ];
}

/** Conteúdo no formato do front com os textos trocados por f (a tradução) */
export function traduzirConteudo(d: any, f: (s: string) => string) {
  return {
    ...d,
    disciplinas: d.disciplinas.map((x: any) => ({ ...x, nome: mapear(x.nome, f) })),
    questoes: d.questoes.map((q: any) => ({
      ...q, assunto: mapear(q.assunto, f), enunciado: mapear(q.enunciado, f), alts: mapear(q.alts, f), coment: mapear(q.coment, f), explicacao: mapear(q.explicacao, f),
    })),
    decks: d.decks.map((k: any) => ({ ...k, nome: mapear(k.nome, f), cards: k.cards.map((c: any[]) => [mapear(c[0], f), mapear(c[1], f), c[2]]) })),
    resumos: d.resumos.map((r: any) => ({ ...r, titulo: mapear(r.titulo, f), intro: mapear(r.intro, f), secoes: mapear(r.secoes, f), macetes: mapear(r.macetes, f) })),
    pilulas: d.pilulas.map((p: any) => ({ ...p, titulo: mapear(p.titulo, f), texto: mapear(p.texto, f) })),
  };
}

/** Todas as traduções gravadas de um idioma (hash → texto) */
export async function mapaTraducoes(idioma: Idioma) {
  const [r] = await pool.query<any[]>('SELECT hash, texto FROM traducoes WHERE idioma = ?', [idioma]);
  return new Map<string, string>(r.map((x) => [x.hash, x.texto]));
}

// ---------- tradução pela IA (script e aprovação de questão) ----------
let cliente: GoogleGenAI | null = null;
const ia = () => (cliente ||= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! }));

const INSTRUCAO = (idioma: Idioma) =>
  `You translate dentistry study material written in Brazilian Portuguese into ${NOME_IDIOMA[idioma]} for dental students. ` +
  'Use the standard dental and medical terminology of that language. Keep the JSON structure exactly: same keys, same array lengths, ' +
  'same order; translate only the string values. Keep markdown such as **bold** and image links ![...](url) intact (do not change URLs), ' +
  'keep line breaks, numbers, units, drug names, acronyms of classifications (e.g. AAP/EFP, ASA) and proper names of exam boards and ' +
  'institutions as they are. Brazilian-specific names (e.g. ENEM, SUS, CFO, ANVISA) stay in Portuguese. Return only JSON.';

/**
 * Traduz uma lista de unidades (objetos/listas de textos) e devolve os pares [original, tradução].
 * Unidade cuja tradução não volta com a mesma quantidade de textos é descartada (o português continua valendo).
 */
export async function traduzirUnidades(lista: any[], idioma: Idioma): Promise<[string, string][]> {
  if (!lista.length || idioma === 'pt') return [];
  // Cada unidade sob uma chave própria (u0, u1...): numa lista solta a IA às vezes junta duas unidades vizinhas
  const r = await ia().models.generateContent({
    model: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(Object.fromEntries(lista.map((u, i) => [`u${i}`, u]))) }] }],
    // Tradução não precisa de raciocínio: MINIMAL deixa o lote várias vezes mais rápido
    config: { systemInstruction: INSTRUCAO(idioma), responseMimeType: 'application/json', temperature: 0.2, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } },
  });
  let v: any;
  try {
    v = JSON.parse(r.text || 'null');
  } catch {
    v = null;
  }
  // Às vezes a IA devolve o objeto dentro de uma lista ([{u0, u1...}]): junta os objetos da lista
  if (Array.isArray(v)) v = Object.assign({}, ...v.filter((x) => x && typeof x === 'object' && !Array.isArray(x)));
  if (!v || typeof v !== 'object') return [];
  const pares: [string, string][] = [];
  lista.forEach((u, i) => {
    const a = textosDe(u), b = textosDe(v[`u${i}`]);
    if (a.length === b.length) a.forEach((s, j) => pares.push([s, b[j]]));
  });
  return pares;
}

export async function gravarTraducoes(pares: [string, string][], idioma: Idioma) {
  if (!pares.length) return;
  await pool.query(
    'INSERT INTO traducoes (hash, idioma, texto) VALUES ? ON DUPLICATE KEY UPDATE texto = VALUES(texto)',
    [pares.map(([o, t]) => [hashTexto(o), idioma, t])],
  );
}

/** Traduz para en e es o que ainda falta nestas unidades (usado ao publicar uma questão nova) */
export async function traduzirFaltantes(lista: any[]) {
  if (!process.env.GEMINI_API_KEY) return;
  for (const idioma of ['en', 'es'] as Idioma[]) {
    const [r] = await pool.query<any[]>('SELECT hash FROM traducoes WHERE idioma = ? AND hash IN (?)', [idioma, lista.flatMap(textosDe).map(hashTexto).concat('')]);
    const tem = new Set(r.map((x) => x.hash));
    const faltam = lista.filter((u) => textosDe(u).some((s) => !tem.has(hashTexto(s))));
    if (faltam.length) await gravarTraducoes(await traduzirUnidades(faltam, idioma), idioma);
  }
}
