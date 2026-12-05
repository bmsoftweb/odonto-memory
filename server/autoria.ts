import type { Express, Request, Response } from 'express';
import { pool, lerJson } from './db.js';
import { exigirAdmin, exigirProfessor } from './auth.js';
import { limparCacheConteudo } from './conteudo.js';
import { traduzirFaltantes, unidadeQuestao } from './traducao.js';

/**
 * Questões escritas por professores parceiros.
 * Fluxo: rascunho → em_revisao → publicada (aprovada pelo admin) ou recusada (volta para o professor corrigir).
 * Questões de prova importadas (sem autor) também entram na revisão do admin.
 * Só as publicadas chegam aos alunos (carregarConteudo).
 */
type Rota = (req: Request, res: Response) => Promise<unknown>;
const h = (fn: Rota) => async (req: Request, res: Response) => {
  try {
    await fn(req, res);
  } catch (err: any) {
    if (!res.headersSent) res.status(err.status || 500).json({ error: err.message || 'Erro interno.' });
  }
};
const erro = (msg: string, status = 400) => Object.assign(new Error(msg), { status });

const NIVEIS = ['Graduação', 'Residência', 'Concurso', 'Especialização'];

/** Valida e normaliza a questão vinda do formulário */
async function validar(b: any) {
  const txt = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
  const disc = txt(b?.disc, 20);
  const [d] = await pool.query<any[]>('SELECT 1 FROM disciplinas WHERE id = ?', [disc]);
  if (!d.length) throw erro('Escolha a disciplina.');
  const enunciado = txt(b?.enunciado, 5000);
  if (enunciado.length < 10) throw erro('Escreva o enunciado.');
  const alts = (Array.isArray(b?.alts) ? b.alts : []).map((x: unknown) => txt(x, 1000)).slice(0, 5);
  while (alts.length && !alts[alts.length - 1]) alts.pop(); // alternativas vazias no fim não contam
  if (alts.length < 2 || alts.some((a: string) => !a)) throw erro('Preencha de 2 a 5 alternativas, sem deixar uma vazia no meio.');
  const correta = Number(b?.correta);
  if (!Number.isInteger(correta) || correta < 0 || correta >= alts.length) throw erro('Marque a alternativa correta.');
  const coment = (Array.isArray(b?.coment) ? b.coment : []).map((x: unknown) => txt(x, 2000)).slice(0, alts.length);
  const dif = [1, 2, 3].includes(Number(b?.dif)) ? Number(b.dif) : 2;
  return {
    disc,
    assunto: txt(b?.assunto, 120) || 'Geral',
    nivel: NIVEIS.includes(b?.nivel) ? b.nivel : 'Graduação',
    dif,
    enunciado,
    alts,
    correta,
    coment,
    explicacao: txt(b?.explicacao, 5000),
  };
}

const paraFront = (q: any) => ({
  id: q.id,
  disc: q.disciplina_id,
  assunto: q.assunto,
  nivel: q.nivel,
  dif: Number(q.dificuldade),
  enunciado: q.enunciado,
  alts: lerJson<string[]>(q.alternativas, []),
  correta: Number(q.correta),
  coment: lerJson<string[]>(q.comentarios, []),
  explicacao: q.explicacao || '',
  ...(q.banca || q.instituicao
    ? { fonte: { banca: q.banca || '', instituicao: q.instituicao || '', ano: q.ano || null, cargo: q.cargo || '', adaptada: !!q.adaptada } }
    : {}),
  status: q.status,
  motivo: q.motivo_recusa || '',
  enviado: q.enviado_em,
  revisado: q.revisado_em,
  atualizado: q.atualizado_em,
  ...(q.autor_nome ? { autor: q.autor_nome, autorEmail: q.autor_email } : {}),
});

export function registrarRotasAutoria(app: Express) {
  // ---------- professor: as próprias questões ----------
  app.get('/api/prof/questoes', exigirProfessor, h(async (_req, res) => {
    const [rows] = await pool.query<any[]>('SELECT * FROM questoes WHERE autor_id = ? ORDER BY atualizado_em DESC', [res.locals.aluno.id]);
    res.json({ questoes: rows.map(paraFront) });
  }));

  app.post('/api/prof/questoes', exigirProfessor, h(async (req, res) => {
    const q = await validar(req.body);
    const enviar = req.body?.enviar === true;
    const id = `p${res.locals.aluno.id}-${Date.now().toString(36)}`;
    await pool.query(
      `INSERT INTO questoes (id, disciplina_id, assunto, nivel, dificuldade, enunciado, alternativas, correta, comentarios, explicacao, origem, autor_id, status, enviado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'professor', ?, ?, ${enviar ? 'NOW()' : 'NULL'})`,
      [id, q.disc, q.assunto, q.nivel, q.dif, q.enunciado, JSON.stringify(q.alts), q.correta, JSON.stringify(q.coment), q.explicacao,
        res.locals.aluno.id, enviar ? 'em_revisao' : 'rascunho'],
    );
    res.json({ id });
  }));

  /** Dono da questão e ainda não publicada (publicada só o admin mexe, para não mudar o que os alunos já responderam) */
  async function propria(id: string, alunoId: number) {
    const [r] = await pool.query<any[]>('SELECT status FROM questoes WHERE id = ? AND autor_id = ?', [id, alunoId]);
    if (!r.length) throw erro('Questão não encontrada.', 404);
    if (r[0].status === 'publicada') throw erro('Questão já publicada; peça a alteração ao administrador.', 409);
  }

  app.put('/api/prof/questoes/:id', exigirProfessor, h(async (req, res) => {
    const id = String(req.params.id).slice(0, 40);
    await propria(id, res.locals.aluno.id);
    const q = await validar(req.body);
    const enviar = req.body?.enviar === true;
    await pool.query(
      `UPDATE questoes SET disciplina_id = ?, assunto = ?, nivel = ?, dificuldade = ?, enunciado = ?, alternativas = ?, correta = ?, comentarios = ?, explicacao = ?,
         status = ?, enviado_em = ${enviar ? 'NOW()' : 'enviado_em'}, motivo_recusa = ${enviar ? 'NULL' : 'motivo_recusa'}
       WHERE id = ?`,
      [q.disc, q.assunto, q.nivel, q.dif, q.enunciado, JSON.stringify(q.alts), q.correta, JSON.stringify(q.coment), q.explicacao,
        enviar ? 'em_revisao' : 'rascunho', id],
    );
    res.json({ ok: true });
  }));

  app.delete('/api/prof/questoes/:id', exigirProfessor, h(async (req, res) => {
    const id = String(req.params.id).slice(0, 40);
    await propria(id, res.locals.aluno.id);
    await pool.query('DELETE FROM questoes WHERE id = ?', [id]);
    res.json({ ok: true });
  }));

  // ---------- administrador: revisão ----------
  app.get('/api/admin/revisao', exigirAdmin, h(async (req, res) => {
    const por = [20, 50, 100].includes(Number(req.query.por)) ? Number(req.query.por) : 20;
    const pagina = Math.max(1, Math.floor(Number(req.query.pagina) || 1));
    const [[t]] = await pool.query<any[]>(`SELECT COUNT(*) AS n FROM questoes WHERE status = 'em_revisao'`);
    const [rows] = await pool.query<any[]>(
      `SELECT q.*, a.nome AS autor_nome, a.email AS autor_email FROM questoes q LEFT JOIN alunos a ON a.id = q.autor_id
        WHERE q.status = 'em_revisao' ORDER BY q.enviado_em, q.id LIMIT ? OFFSET ?`,
      [por, (pagina - 1) * por],
    );
    res.json({ total: Number(t.n), pagina, por, questoes: rows.map(paraFront) });
  }));

  app.post('/api/admin/revisao/:id', exigirAdmin, h(async (req, res) => {
    const id = String(req.params.id).slice(0, 40);
    const aprovar = req.body?.acao === 'aprovar';
    const motivo = String(req.body?.motivo || '').trim().slice(0, 500);
    if (!aprovar && !motivo) throw erro('Escreva o motivo da recusa para o professor corrigir.');
    const [r] = await pool.query<any>(
      `UPDATE questoes SET status = ?, revisor_id = ?, revisado_em = NOW(), motivo_recusa = ? WHERE id = ? AND status = 'em_revisao'`,
      [aprovar ? 'publicada' : 'recusada', res.locals.aluno.id, aprovar ? null : motivo, id],
    );
    if (!r.affectedRows) throw erro('A questão não está mais aguardando revisão.', 409);
    if (aprovar) limparCacheConteudo();
    res.json({ ok: true });
    if (aprovar) {
      // Traduz a questão publicada para en/es depois de responder (o admin não espera a IA).
      // ponytail: na Vercel a função pode congelar antes de terminar; o que escapar, o scripts/traduzir-conteudo.ts pega depois.
      const [q] = await pool.query<any[]>('SELECT * FROM questoes WHERE id = ?', [id]);
      traduzirFaltantes([unidadeQuestao(paraFront(q[0]))]).then(limparCacheConteudo, (e) => console.error('[tradução]', e.message));
    }
  }));

  // ---------- administrador: quem é professor ----------
  app.get('/api/admin/usuarios', exigirAdmin, h(async (req, res) => {
    const busca = String(req.query.busca || '').trim().slice(0, 100);
    const [rows] = await pool.query<any[]>(
      `SELECT a.id, a.nome, a.email, a.perfil,
              (SELECT COUNT(*) FROM questoes q WHERE q.autor_id = a.id AND q.status = 'publicada') AS publicadas
         FROM alunos a
        WHERE ${busca ? '(a.nome LIKE ? OR a.email LIKE ?)' : "a.perfil = 'professor'"}
        ORDER BY a.nome LIMIT 50`,
      busca ? [`%${busca}%`, `%${busca}%`] : [],
    );
    res.json({ usuarios: rows.map((u) => ({ id: String(u.id), nome: u.nome, email: u.email, perfil: u.perfil, publicadas: Number(u.publicadas) })) });
  }));

  app.patch('/api/admin/usuarios/:id', exigirAdmin, h(async (req, res) => {
    const perfil = req.body?.perfil;
    if (!['aluno', 'professor'].includes(perfil)) throw erro('Perfil inválido.');
    const [r] = await pool.query<any>("UPDATE alunos SET perfil = ? WHERE id = ? AND perfil <> 'admin'", [perfil, Number(req.params.id)]);
    if (!r.affectedRows) throw erro('Usuário não encontrado (ou é administrador).', 404);
    res.json({ ok: true });
  }));
}
