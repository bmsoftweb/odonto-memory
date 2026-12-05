import { GoogleGenAI } from '@google/genai';
import { pool } from './db.js';
import { NOME_IDIOMA, type Idioma } from './traducao.js';

/** Cúspide, a tutora com IA (Gemini). Sem GEMINI_API_KEY o front esconde os botões de IA. */
export const iaConfigurada = () => Boolean(process.env.GEMINI_API_KEY);
const MODELO = () => process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
const LIMITE_DIA = () => Number(process.env.IA_LIMITE_DIA) || 60;

let cliente: GoogleGenAI | null = null;
const ia = () => (cliente ||= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! }));

const SISTEMA = (idioma: Idioma = 'pt') =>
  'Você é a Cúspide, tutora de odontologia do app de estudos ODONTOmemory, para estudantes de graduação, residência e concursos. ' +
  `Responda sempre em ${NOME_IDIOMA[idioma]}, de forma didática, precisa e objetiva. Quando útil, cite a referência clássica do tema ` +
  '(por exemplo, classificação AAP/EFP 2017, Malamed, diretriz AHA). Se não tiver certeza, diga. Escreva em texto simples, sem markdown: ' +
  'parágrafos curtos e listas com hífen. Foque no estudo; não oriente o tratamento de um paciente real específico.';

/** Conta uma chamada do aluno no dia; erro 429 quando passa do limite */
async function contarUso(alunoId: number) {
  await pool.query(
    'INSERT INTO ia_uso (aluno_id, dia, chamadas) VALUES (?, CURDATE(), 1) ON DUPLICATE KEY UPDATE chamadas = chamadas + 1',
    [alunoId],
  );
  const [r] = await pool.query<any[]>('SELECT chamadas FROM ia_uso WHERE aluno_id = ? AND dia = CURDATE()', [alunoId]);
  if (Number(r[0]?.chamadas) > LIMITE_DIA()) {
    throw Object.assign(new Error(`Você usou as ${LIMITE_DIA()} perguntas de IA de hoje. Amanhã tem mais.`), { status: 429 });
  }
}

export interface Mensagem {
  role: 'user' | 'assistant';
  content: string;
}

export async function conversar(alunoId: number, mensagens: Mensagem[], contexto?: string, idioma: Idioma = 'pt'): Promise<string> {
  if (!iaConfigurada()) throw Object.assign(new Error('IA não configurada no servidor (GEMINI_API_KEY).'), { status: 503 });
  const hist = (Array.isArray(mensagens) ? mensagens : [])
    .filter((m) => m && typeof m.content === 'string' && m.content.trim())
    .slice(-16)
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content.slice(0, 6000) }] }));
  if (!hist.length || hist[hist.length - 1].role !== 'user') throw Object.assign(new Error('Envie uma pergunta.'), { status: 400 });
  await contarUso(alunoId);
  const r = await ia().models.generateContent({
    model: MODELO(),
    contents: hist,
    config: { systemInstruction: SISTEMA(idioma) + (contexto ? `\n\nContexto de estudo do aluno:\n${String(contexto).slice(0, 6000)}` : '') },
  });
  return (r.text || '').trim() || 'Não consegui responder agora. Tente de novo.';
}

export interface QuestaoGerada {
  enunciado: string;
  alternativas: string[];
  correta: number;
  explicacao: string;
}

export async function questaoParecida(alunoId: number, contexto: string, idioma: Idioma = 'pt'): Promise<QuestaoGerada> {
  if (!iaConfigurada()) throw Object.assign(new Error('IA não configurada no servidor (GEMINI_API_KEY).'), { status: 503 });
  await contarUso(alunoId);
  const r = await ia().models.generateContent({
    model: MODELO(),
    contents: [{
      role: 'user',
      parts: [{ text: `Crie UMA questão inédita de múltipla escolha, do mesmo tema e nível desta, sem copiar o enunciado:\n${String(contexto).slice(0, 6000)}\n\nResponda somente com JSON no formato {"enunciado": string, "alternativas": [5 strings], "correta": número de 0 a 4, "explicacao": string}.` }],
    }],
    config: { systemInstruction: SISTEMA(idioma), responseMimeType: 'application/json' },
  });
  let v: any = null;
  try {
    v = JSON.parse((r.text || '').match(/\{[\s\S]*\}/)?.[0] || 'null');
  } catch {
    v = null;
  }
  if (!v || typeof v.enunciado !== 'string' || !Array.isArray(v.alternativas) || v.alternativas.length < 2 || !Number.isInteger(v.correta) || v.correta < 0 || v.correta >= Math.min(5, v.alternativas.length)) {
    throw Object.assign(new Error('A IA devolveu uma questão em formato inválido. Tente de novo.'), { status: 502 });
  }
  return { enunciado: v.enunciado, alternativas: v.alternativas.slice(0, 5).map(String), correta: v.correta, explicacao: String(v.explicacao || '') };
}
