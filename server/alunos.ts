import bcrypt from 'bcryptjs';
import type { Express, Request, Response } from 'express';
import { pool } from './db.js';
import { ADMINS, ehAdmin, ehProfessor, exigirAdmin } from './auth.js';
import { cobrancaConfigurada, cpfValido, DIAS_TESTE } from './assinatura.js';

/** Manutenção de alunos pelo administrador (tela "Alunos", aberta pelo indicador "alunos cadastrados") */
type Rota = (req: Request, res: Response) => Promise<unknown>;
const h = (fn: Rota) => async (req: Request, res: Response) => {
  try {
    await fn(req, res);
  } catch (err: any) {
    if (err?.code === 'ER_DUP_ENTRY') return void res.status(409).json({ error: 'Já existe uma conta com este e-mail.' });
    if (!res.headersSent) res.status(err.status || 500).json({ error: err.message || 'Erro interno.' });
  }
};
const erro = (msg: string, status = 400) => Object.assign(new Error(msg), { status });

const CAMPOS = `a.id, a.nome, a.email, a.cpf, a.perfil, a.ativo, a.email_confirmado,
  DATE_FORMAT(a.criado_em, '%Y-%m-%d %H:%i') AS criado_em, DATE_FORMAT(a.ultimo_acesso, '%Y-%m-%d %H:%i') AS ultimo_acesso,
  DATE_FORMAT(DATE_ADD(DATE(a.criado_em), INTERVAL ${DIAS_TESTE} DAY), '%Y-%m-%d') AS teste_ate,
  DATE_FORMAT((SELECT MAX(s.valido_ate) FROM assinaturas s WHERE s.aluno_id = a.id), '%Y-%m-%d') AS pago_ate,
  DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS hoje`;

/** Mesma regra do acessoDe, calculada por linha */
const publico = (a: any) => {
  const acesso = !cobrancaConfigurada() ? 'livre' : ehProfessor(a) ? 'equipe'
    : a.pago_ate && a.pago_ate >= a.hoje ? 'assinatura' : a.hoje < a.teste_ate ? 'teste' : 'amostra';
  return {
    id: String(a.id), nome: a.nome, email: a.email, cpf: a.cpf || '', perfil: ehAdmin(a) ? 'admin' : a.perfil,
    ativo: !!a.ativo, email_confirmado: !!a.email_confirmado, criado_em: a.criado_em, ultimo_acesso: a.ultimo_acesso,
    acesso, pago_ate: a.pago_ate, teste_ate: a.teste_ate,
  };
};

/** Valida o formulário; senha obrigatória só na inclusão */
function dados(b: any, novo: boolean) {
  const nome = String(b?.nome || '').trim().slice(0, 120);
  const email = String(b?.email || '').trim().toLowerCase().slice(0, 180);
  const cpf = String(b?.cpf || '').replace(/\D/g, '');
  const senha = String(b?.senha || '');
  if (nome.length < 2) throw erro('Informe o nome.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw erro('Informe um e-mail válido.');
  if (cpf && !cpfValido(cpf)) throw erro('CPF inválido.');
  if ((novo || senha) && senha.length < 6) throw erro('A senha precisa de pelo menos 6 caracteres.');
  if (!['aluno', 'professor'].includes(b?.perfil)) throw erro('Perfil inválido.');
  return { nome, email, cpf: cpf || null, senha, perfil: b.perfil as string, ativo: b?.ativo ? 1 : 0, email_confirmado: b?.email_confirmado ? 1 : 0 };
}

async function buscar(id: number) {
  const [r] = await pool.query<any[]>(`SELECT ${CAMPOS} FROM alunos a WHERE a.id = ?`, [id]);
  if (!r.length) throw erro('Usuário não encontrado.', 404);
  return r[0];
}

export function registrarRotasAlunos(app: Express) {
  // Sinal do navegador a cada minuto (o exigirAluno já grava a atividade)
  app.post('/api/pulso', (_req, res) => void res.json({ ok: true }));

  /** Quem está on-line: atividade nos últimos 3 minutos */
  app.get('/api/admin/online', exigirAdmin, h(async (_req, res) => {
    const [rows] = await pool.query<any[]>(
      `SELECT ${CAMPOS}, TIMESTAMPDIFF(SECOND, a.ultimo_acesso, NOW()) AS seg FROM alunos a
        WHERE a.ativo = 1 AND a.ultimo_acesso >= DATE_SUB(NOW(), INTERVAL 3 MINUTE) ORDER BY a.ultimo_acesso DESC`,
    );
    res.json(rows.map((a) => ({ ...publico(a), seg: Number(a.seg) || 0 })));
  }));

  app.get('/api/admin/alunos', exigirAdmin, h(async (req, res) => {
    const busca = String(req.query.busca || '').trim().slice(0, 100);
    const situacao = String(req.query.situacao || 'ativos');
    const por = [20, 50, 100].includes(Number(req.query.por)) ? Number(req.query.por) : 20;
    const pagina = Math.max(1, Math.floor(Number(req.query.pagina) || 1));
    const where: string[] = [], args: unknown[] = [];
    if (busca) { where.push('(a.nome LIKE ? OR a.email LIKE ? OR a.cpf LIKE ?)'); args.push(`%${busca}%`, `%${busca}%`, `%${busca.replace(/\D/g, '') || busca}%`); }
    if (situacao === 'ativos') where.push('a.ativo = 1');
    else if (situacao === 'inativos') where.push('a.ativo = 0');
    // Administrador também é quem está em ADMIN_EMAILS (mesma regra do ehAdmin)
    const ehAdm = `(a.perfil = 'admin' OR LOWER(a.email) IN (?))`, adms = ADMINS.length ? ADMINS : [''];
    const perfil = String(req.query.perfil || '');
    if (perfil === 'admin') { where.push(ehAdm); args.push(adms); }
    else if (perfil === 'aluno' || perfil === 'professor') { where.push(`a.perfil = ? AND NOT ${ehAdm}`); args.push(perfil, adms); }
    const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const [[t]] = await pool.query<any[]>(`SELECT COUNT(*) AS n FROM alunos a ${w}`, args);
    const [rows] = await pool.query<any[]>(`SELECT ${CAMPOS} FROM alunos a ${w} ORDER BY a.nome LIMIT ? OFFSET ?`, [...args, por, (pagina - 1) * por]);
    res.json({ total: Number(t.n), pagina, por, alunos: rows.map(publico) });
  }));

  app.get('/api/admin/alunos/:id', exigirAdmin, h(async (req, res) => {
    res.json({ aluno: publico(await buscar(Number(req.params.id))) });
  }));

  app.post('/api/admin/alunos', exigirAdmin, h(async (req, res) => {
    const d = dados(req.body, true);
    const [r] = await pool.query<any>(
      'INSERT INTO alunos (nome, email, cpf, senha_hash, perfil, ativo, email_confirmado) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [d.nome, d.email, d.cpf, bcrypt.hashSync(d.senha, 10), d.perfil, d.ativo, d.email_confirmado],
    );
    res.json({ aluno: publico(await buscar(r.insertId)) });
  }));

  app.put('/api/admin/alunos/:id', exigirAdmin, h(async (req, res) => {
    const id = Number(req.params.id);
    const atual = await buscar(id);
    const admin = ehAdmin(atual);
    const d = dados({ ...req.body, perfil: admin ? 'aluno' : req.body?.perfil }, false);
    if (id === res.locals.aluno.id && !d.ativo) throw erro('Você não pode desativar a sua própria conta.');
    await pool.query(
      `UPDATE alunos SET nome = ?, email = ?, cpf = ?, ativo = ?, email_confirmado = ?${admin ? '' : ', perfil = ?'}${d.senha ? ', senha_hash = ?' : ''} WHERE id = ?`,
      [d.nome, d.email, d.cpf, d.ativo, d.email_confirmado, ...(admin ? [] : [d.perfil]), ...(d.senha ? [bcrypt.hashSync(d.senha, 10)] : []), id],
    );
    res.json({ aluno: publico(await buscar(id)) });
  }));

  /** Exclui só quem não tem movimentação; com respostas, assinatura ou questões, desativa */
  app.delete('/api/admin/alunos/:id', exigirAdmin, h(async (req, res) => {
    const id = Number(req.params.id);
    const atual = await buscar(id);
    if (id === res.locals.aluno.id || ehAdmin(atual)) throw erro('Administradores não podem ser excluídos por aqui.');
    const [[m]] = await pool.query<any[]>(
      `SELECT (SELECT COUNT(*) FROM respostas WHERE aluno_id = ?) + (SELECT COUNT(*) FROM assinaturas WHERE aluno_id = ?)
            + (SELECT COUNT(*) FROM questoes WHERE autor_id = ? OR revisor_id = ?) AS n`,
      [id, id, id, id],
    );
    if (Number(m.n)) {
      await pool.query('UPDATE alunos SET ativo = 0 WHERE id = ?', [id]);
      return res.json({ desativado: true });
    }
    await pool.query('DELETE FROM alunos WHERE id = ?', [id]);
    res.json({ excluido: true });
  }));
}
