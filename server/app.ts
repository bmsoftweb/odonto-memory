import 'dotenv/config';
import express, { Request, Response } from 'express';
import { pool, lerJson } from './db.js';
import { registrarRotasConta, exigirAluno, exigirAdmin, alunoPublico, trocarSenha } from './auth.js';
import { carregarConteudo, importarConteudo } from './conteudo.js';
import { conversar, questaoParecida, iaConfigurada } from './ia.js';
import { idiomaReq } from './traducao.js';
import { registrarRotasAutoria } from './autoria.js';
import { registrarRotasAlunos } from './alunos.js';
import { acessoDe, exigirAcesso, registrarRotasAssinatura, registrarWebhookStripe, QUESTOES_DIA_AMOSTRA } from './assinatura.js';

type Rota = (req: Request, res: Response) => Promise<unknown>;
/** Erros com .status viram a resposta; o resto é 500 */
const h = (fn: Rota) => async (req: Request, res: Response) => {
  try {
    await fn(req, res);
  } catch (err: any) {
    if (!res.headersSent) res.status(err.status || 500).json({ error: err.message || 'Erro interno.' });
  }
};

/** Contagem da primeira tentativa de cada aluno, por alternativa */
async function estatistica(questaoId: string) {
  const [rows] = await pool.query<any[]>(
    'SELECT alternativa, COUNT(*) AS n FROM respostas WHERE questao_id = ? AND primeira = 1 GROUP BY alternativa',
    [questaoId],
  );
  const por = [0, 0, 0, 0, 0];
  let total = 0;
  for (const r of rows) {
    const i = Number(r.alternativa);
    if (i >= 0 && i < 5) { por[i] = Number(r.n); total += Number(r.n); }
  }
  return { total, por };
}

/** App Express com todas as rotas /api. Local: server.ts adiciona o Vite e o listen; Vercel: api/index.ts */
export function createApp() {
  const app = express();
  app.set('trust proxy', true);
  registrarWebhookStripe(app); // antes do express.json: precisa do corpo cru
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/status', h(async (_req, res) => {
    const t = Date.now();
    await pool.query('SELECT 1');
    res.json({ ok: true, banco: 'conectado', latenciaMs: Date.now() - t, ia: iaConfigurada() });
  }));

  registrarRotasConta(app);

  // ==========================================================
  // Daqui para baixo, toda rota /api exige sessão
  // ==========================================================
  app.use('/api', exigirAluno);

  app.get('/api/me', h(async (_req, res) => {
    const acesso = await acessoDe(res.locals.aluno);
    res.json({ aluno: alunoPublico(res.locals.aluno), ia: iaConfigurada(), acesso: { ...acesso, questoesDia: QUESTOES_DIA_AMOSTRA } });
  }));

  app.post('/api/senha', h(trocarSenha));

  app.patch('/api/me', h(async (req, res) => {
    const nome = String(req.body?.nome || '').trim().slice(0, 120);
    const objetivo = String(req.body?.objetivo || '').slice(0, 40) || null;
    if (nome.length < 2) return res.status(400).json({ error: 'Informe seu nome.' });
    await pool.query('UPDATE alunos SET nome = ?, objetivo = ? WHERE id = ?', [nome, objetivo, res.locals.aluno.id]);
    res.json({ aluno: alunoPublico({ ...res.locals.aluno, nome, objetivo }) });
  }));

  app.get('/api/conteudo', h(async (req, res) => {
    res.set('Cache-Control', 'no-cache');
    const { liberado } = await acessoDe(res.locals.aluno);
    res.json(await carregarConteudo(!liberado, idiomaReq(req)));
  }));

  // Progresso do aluno: um JSON único, gravado por "última alteração vence" (campo upd, em ms)
  app.get('/api/estado', h(async (_req, res) => {
    const [rows] = await pool.query<any[]>('SELECT estado, versao FROM alunos_estado WHERE aluno_id = ?', [res.locals.aluno.id]);
    res.json({ estado: rows.length ? lerJson(rows[0].estado, null) : null, versao: rows.length ? Number(rows[0].versao) : 0 });
  }));

  app.put('/api/estado', h(async (req, res) => {
    const estado = req.body?.estado;
    if (!estado || typeof estado !== 'object' || Array.isArray(estado)) return res.status(400).json({ error: 'Estado inválido.' });
    const versao = Number(estado.upd) || Date.now();
    const json = JSON.stringify(estado);
    if (json.length > 4_000_000) return res.status(413).json({ error: 'Progresso grande demais para salvar.' });
    const [rows] = await pool.query<any[]>('SELECT estado, versao FROM alunos_estado WHERE aluno_id = ?', [res.locals.aluno.id]);
    if (rows.length && Number(rows[0].versao) > versao) {
      // Outro aparelho salvou algo mais novo: devolve o do servidor para o front adotar
      return res.status(409).json({ estado: lerJson(rows[0].estado, null), versao: Number(rows[0].versao) });
    }
    await pool.query(
      'INSERT INTO alunos_estado (aluno_id, estado, versao) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE estado = VALUES(estado), versao = VALUES(versao)',
      [res.locals.aluno.id, json, versao],
    );
    res.json({ ok: true, versao });
  }));

  app.post('/api/respostas', h(async (req, res) => {
    const questaoId = String(req.body?.questao_id || '').slice(0, 40);
    const alternativa = Number(req.body?.alternativa);
    const origem = req.body?.origem === 'simulado' ? 'simulado' : 'banco';
    const [q] = await pool.query<any[]>("SELECT correta FROM questoes WHERE id = ? AND status = 'publicada'", [questaoId]);
    if (!q.length) return res.status(404).json({ error: 'Questão não encontrada.' });
    if (!Number.isInteger(alternativa) || alternativa < 0 || alternativa > 4) return res.status(400).json({ error: 'Alternativa inválida.' });
    const [ja] = await pool.query<any[]>('SELECT 1 FROM respostas WHERE aluno_id = ? AND questao_id = ? LIMIT 1', [res.locals.aluno.id, questaoId]);
    await pool.query(
      'INSERT INTO respostas (aluno_id, questao_id, alternativa, acertou, primeira, origem) VALUES (?, ?, ?, ?, ?, ?)',
      [res.locals.aluno.id, questaoId, alternativa, alternativa === Number(q[0].correta) ? 1 : 0, ja.length ? 0 : 1, origem],
    );
    res.json(await estatistica(questaoId));
  }));

  app.get('/api/questoes/:id/estatistica', h(async (req, res) => {
    res.json(await estatistica(String(req.params.id).slice(0, 40)));
  }));

  app.post('/api/ia/chat', exigirAcesso, h(async (req, res) => {
    res.json({ texto: await conversar(Number(res.locals.aluno.id), req.body?.mensagens, req.body?.contexto, idiomaReq(req)) });
  }));

  app.post('/api/ia/questao', exigirAcesso, h(async (req, res) => {
    res.json(await questaoParecida(Number(res.locals.aluno.id), String(req.body?.contexto || ''), idiomaReq(req)));
  }));

  // ==========================================================
  // Administração (perfil admin ou e-mail em ADMIN_EMAILS)
  // ==========================================================
  app.get('/api/admin/resumo', exigirAdmin, h(async (_req, res) => {
    const [[a]] = await pool.query<any[]>(
      `SELECT COUNT(*) AS alunos, SUM(email_confirmado = 1) AS confirmados,
              SUM(ultimo_acesso >= DATE_SUB(NOW(), INTERVAL 7 DAY)) AS ativos7d,
              SUM(criado_em >= DATE_SUB(NOW(), INTERVAL 7 DAY)) AS novos7d,
              (SELECT COUNT(DISTINCT aluno_id) FROM assinaturas WHERE status <> 'pendente' AND valido_ate >= CURDATE()) AS assinantes FROM alunos`,
    );
    const [[r]] = await pool.query<any[]>('SELECT COUNT(*) AS respostas, SUM(criado_em >= CURDATE()) AS hoje FROM respostas');
    const [[c]] = await pool.query<any[]>(
      `SELECT (SELECT COUNT(*) FROM questoes WHERE ativo = 1 AND status = 'publicada') AS questoes, (SELECT COUNT(*) FROM questoes WHERE status = 'em_revisao') AS revisao, (SELECT COUNT(*) FROM decks WHERE ativo = 1) AS decks,
              (SELECT COUNT(*) FROM cards) AS cards, (SELECT COUNT(*) FROM resumos WHERE ativo = 1) AS resumos, (SELECT COUNT(*) FROM pilulas WHERE ativo = 1) AS pilulas`,
    );
    const [dificeis] = await pool.query<any[]>(
      `SELECT r.questao_id AS id, q.assunto, COUNT(*) AS n, ROUND(100 * AVG(r.acertou)) AS acerto
         FROM respostas r JOIN questoes q ON q.id = r.questao_id
        WHERE r.primeira = 1 GROUP BY r.questao_id, q.assunto HAVING n >= 5 ORDER BY acerto, n DESC LIMIT 10`,
    );
    const num = (o: any) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v) || 0]));
    res.json({ alunos: num(a), respostas: num(r), conteudo: num(c), dificeis: dificeis.map((d) => ({ ...d, n: Number(d.n), acerto: Number(d.acerto) })) });
  }));

  app.post('/api/admin/importar', exigirAdmin, h(async (req, res) => {
    res.json(await importarConteudo(req.body));
  }));

  registrarRotasAutoria(app);
  registrarRotasAlunos(app);
  registrarRotasAssinatura(app);

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
  return app;
}
