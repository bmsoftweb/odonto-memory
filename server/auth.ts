import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { Express, NextFunction, Request, Response } from 'express';
import { pool } from './db.js';
import { emailConfigurado, enviarEmail } from './email.js';
import { idiomaReq, type Idioma } from './traducao.js';

/** Textos dos e-mails por idioma ({nome} e {hora} são trocados na hora de montar) */
const EMAIL: Record<Idioma, Record<string, string>> = {
  pt: {
    cadAssunto: 'Confirme seu cadastro no ODONTOmemory', cadTitulo: 'Olá, {nome}!', cadCorpo: 'Falta só confirmar seu e-mail para começar a estudar.', cadBotao: 'Confirmar e-mail',
    resAssunto: 'Redefinir sua senha do ODONTOmemory ({hora})', resTitulo: 'Redefinir senha', resCorpo: 'Recebemos um pedido para trocar sua senha. O link vale por 2 horas.', resBotao: 'Criar nova senha',
    copie: 'Se o botão não abrir, copie este endereço:',
  },
  en: {
    cadAssunto: 'Confirm your ODONTOmemory sign-up', cadTitulo: 'Hi, {nome}!', cadCorpo: 'Just confirm your email to start studying.', cadBotao: 'Confirm email',
    resAssunto: 'Reset your ODONTOmemory password ({hora})', resTitulo: 'Reset password', resCorpo: 'We received a request to change your password. The link is valid for 2 hours.', resBotao: 'Create new password',
    copie: 'If the button does not open, copy this address:',
  },
  es: {
    cadAssunto: 'Confirma tu registro en ODONTOmemory', cadTitulo: '¡Hola, {nome}!', cadCorpo: 'Solo falta confirmar tu correo electrónico para empezar a estudiar.', cadBotao: 'Confirmar correo',
    resAssunto: 'Restablece tu contraseña de ODONTOmemory ({hora})', resTitulo: 'Restablecer contraseña', resCorpo: 'Recibimos una solicitud para cambiar tu contraseña. El enlace es válido por 2 horas.', resBotao: 'Crear nueva contraseña',
    copie: 'Si el botón no se abre, copia esta dirección:',
  },
};
const txt = (idioma: Idioma, chave: string, vars: Record<string, string> = {}) =>
  EMAIL[idioma][chave].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

// ==========================================================
// Sessão: token "alunoId.expiracao.assinatura" (HMAC-SHA256)
// ==========================================================
const SEGREDO =
  process.env.SESSION_SECRET ||
  (console.warn('SESSION_SECRET não definido: as sessões expiram a cada reinício do servidor.'),
  crypto.randomBytes(32).toString('hex'));
const VALIDADE_MS = 30 * 24 * 60 * 60 * 1000;

const assinar = (dados: string) => crypto.createHmac('sha256', SEGREDO).update(dados).digest('base64url');

export function emitirToken(alunoId: number): string {
  const dados = `${alunoId}.${Date.now() + VALIDADE_MS}`;
  return `${dados}.${assinar(dados)}`;
}

function lerToken(token: string): number | null {
  const [id, exp, assinatura] = String(token || '').split('.');
  if (!id || !exp || !assinatura) return null;
  const esperada = assinar(`${id}.${exp}`);
  if (esperada.length !== assinatura.length || !crypto.timingSafeEqual(Buffer.from(esperada), Buffer.from(assinatura))) return null;
  if (Number(exp) < Date.now()) return null;
  return Number(id);
}

/** E-mails que entram como administrador (ADMIN_EMAILS no .env, separados por vírgula) */
export const ADMINS = String(process.env.ADMIN_EMAILS || '')
  .split(/[;,\s]+/)
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const ehAdmin = (a: any) => a?.perfil === 'admin' || ADMINS.includes(String(a?.email || '').toLowerCase());

/** Professor parceiro (cadastra questões); o administrador também pode */
export const ehProfessor = (a: any) => a?.perfil === 'professor' || ehAdmin(a);

export const alunoPublico = (a: any) => ({
  id: String(a.id),
  nome: a.nome,
  email: a.email,
  objetivo: a.objetivo || null,
  admin: ehAdmin(a),
  professor: ehProfessor(a),
});

const emailValido = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 180;
const novoToken = () => crypto.randomBytes(24).toString('hex');

/** Endereço público do app para os links dos e-mails (APP_URL ou o host da requisição) */
export function baseUrl(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  const proto = String(req.header('x-forwarded-proto') || req.protocol || 'https').split(',')[0];
  return `${proto}://${req.get('host')}`;
}

// Jost vem do Google Fonts; quem não carrega fonte externa (ex.: Gmail) cai no Arial
const MOLDURA = (titulo: string, corpo: string, link: string, botao: string, idioma: Idioma = 'pt') => `
<link href="https://fonts.googleapis.com/css2?family=Jost:wght@400;600&display=swap" rel="stylesheet">
<div style="font-family:Jost,Arial,sans-serif;max-width:520px;margin:0;padding:8px 4px;color:#2f2b45;text-align:left">
  <div style="font-size:22px;font-weight:600;color:#575176;letter-spacing:.2px"><span style="color:#c76f95">ODONTO</span>memory</div>
  <div style="width:44px;height:3px;background:#D990AE;border-radius:3px;margin:10px 0 26px"></div>
  <h1 style="font-size:22px;font-weight:600;color:#575176;margin:0 0 10px">${titulo}</h1>
  <p style="font-size:15px;line-height:1.6;margin:0 0 26px">${corpo}</p>
  <a href="${link}" style="display:inline-block;background:#575176;color:#ffffff;font-weight:600;font-size:15px;padding:12px 26px;border-radius:10px;text-decoration:none">${botao}</a>
  <p style="font-size:12.5px;line-height:1.5;color:#7a7690;margin:26px 0 0">${txt(idioma, 'copie')}<br><a href="${link}" style="color:#575176;word-break:break-all">${link}</a></p>
  <div style="border-top:1px solid #ECE6DD;margin:26px 0 0;padding-top:12px;font-size:12px;color:#9a96ab">ODONTOmemory · BMsoft</div>
</div>`;

async function mandar(para: string, assunto: string, html: string, link: string) {
  if (!emailConfigurado()) {
    // Desenvolvimento sem SMTP: o link sai no console
    console.log(`[e-mail não configurado] ${assunto} → ${para}: ${link}`);
    return;
  }
  await enviarEmail({ para, assunto, html, nomeRemetente: 'ODONTOmemory' });
}

/** (Re)envia o link de confirmação; reaproveita o token pendente para o link do e-mail anterior continuar valendo */
async function enviarConfirmacao(req: Request, aluno: { id: number; email: string; nome: string; token_confirmacao?: string | null }) {
  let token = aluno.token_confirmacao;
  if (!token) {
    token = novoToken();
    await pool.query('UPDATE alunos SET token_confirmacao = ? WHERE id = ?', [token, aluno.id]);
  }
  const link = `${baseUrl(req)}/api/confirmar?token=${token}`;
  const i = idiomaReq(req);
  await mandar(aluno.email, txt(i, 'cadAssunto'), MOLDURA(txt(i, 'cadTitulo', { nome: aluno.nome.split(' ')[0] }), txt(i, 'cadCorpo'), link, txt(i, 'cadBotao'), i), link);
}

/** Rotas públicas de conta: cadastro, confirmação, login, esqueci a senha, redefinir */
export function registrarRotasConta(app: Express) {
  app.post('/api/cadastro', async (req: Request, res: Response) => {
    try {
      const nome = String(req.body?.nome || '').trim().slice(0, 120);
      const email = String(req.body?.email || '').trim().toLowerCase();
      const senha = typeof req.body?.senha === 'string' ? req.body.senha : '';
      const objetivo = String(req.body?.objetivo || '').slice(0, 40) || null;
      if (nome.length < 2) return res.status(400).json({ error: 'Informe seu nome.' });
      if (!emailValido(email)) return res.status(400).json({ error: 'E-mail inválido.' });
      if (senha.length < 6) return res.status(400).json({ error: 'A senha precisa ter pelo menos 6 caracteres.' });

      const [existe] = await pool.query<any[]>('SELECT id, nome, email, senha_hash, email_confirmado, token_confirmacao FROM alunos WHERE email = ?', [email]);
      if (existe.length) {
        const a = existe[0];
        if (a.email_confirmado) return res.status(409).json({ error: 'Já existe uma conta com este e-mail. Entre ou use "Esqueci a senha".' });
        // Cadastrou de novo com a mesma senha e ainda não confirmou: manda o link outra vez.
        // Só com a senha certa, para ninguém disparar e-mails para o endereço de outra pessoa
        if (!bcrypt.compareSync(senha, a.senha_hash)) return res.status(409).json({ error: 'Este e-mail já foi cadastrado e aguarda confirmação. Para receber o link de novo, entre com seu e-mail e senha.' });
        await enviarConfirmacao(req, a);
        return res.json({ ok: true, confirmar: true });
      }
      // Sem SMTP (desenvolvimento) a conta já nasce confirmada, senão ninguém conseguiria entrar
      const precisaConfirmar = emailConfigurado() || process.env.EXIGIR_CONFIRMACAO === 'true';
      const token = precisaConfirmar ? novoToken() : null;
      const [ins] = await pool.query<any>(
        'INSERT INTO alunos (nome, email, senha_hash, objetivo, email_confirmado, token_confirmacao, perfil) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [nome, email, bcrypt.hashSync(senha, 10), objetivo, precisaConfirmar ? 0 : 1, token, ADMINS.includes(email) ? 'admin' : 'aluno'],
      );
      // Anúncio de origem (migration 009). Separado do INSERT: se falhar, o cadastro vale do mesmo jeito
      const utm = (k: string) => (typeof req.body?.[k] === 'string' && req.body[k].trim().slice(0, 80)) || null;
      const campanha = utm('utm_campaign'), anuncio = utm('utm_content');
      if (campanha || anuncio) {
        await pool.query('UPDATE alunos SET utm_campaign = ?, utm_content = ? WHERE email = ?', [campanha, anuncio, email])
          .catch((e) => console.error('[cadastro] origem não gravada:', e.message));
      }
      if (precisaConfirmar) {
        await enviarConfirmacao(req, { id: ins.insertId, nome, email, token_confirmacao: token });
        return res.json({ ok: true, confirmar: true });
      }
      res.json({ ok: true, confirmar: false });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/confirmar', async (req: Request, res: Response) => {
    const token = String(req.query.token || '');
    try {
      const [r] = await pool.query<any>('UPDATE alunos SET email_confirmado = 1, token_confirmacao = NULL WHERE token_confirmacao = ? AND token_confirmacao IS NOT NULL', [token]);
      res.redirect(r.affectedRows ? '/#entrar-confirmado' : '/#entrar-link-invalido');
    } catch {
      res.redirect('/#entrar-link-invalido');
    }
  });

  app.post('/api/login', async (req: Request, res: Response) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const senha = typeof req.body?.senha === 'string' ? req.body.senha : '';
      const [rows] = await pool.query<any[]>('SELECT * FROM alunos WHERE email = ? LIMIT 1', [email]);
      const a = rows[0];
      if (!a || !bcrypt.compareSync(senha, a.senha_hash)) return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
      if (!a.ativo) return res.status(401).json({ error: 'Conta desativada. Fale com o suporte.' });
      if (!a.email_confirmado) {
        // Senha certa e conta sem confirmar: o link volta a ser enviado a cada tentativa
        await enviarConfirmacao(req, a);
        return res.status(401).json({ error: 'Falta confirmar seu e-mail. Enviamos o link de novo: abra o e-mail (veja também o spam), clique no link e entre de novo.' });
      }
      await pool.query('UPDATE alunos SET ultimo_acesso = NOW() WHERE id = ?', [a.id]);
      res.json({ token: emitirToken(a.id), aluno: alunoPublico(a) });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/esqueci', async (req: Request, res: Response) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const [rows] = await pool.query<any[]>('SELECT id, nome FROM alunos WHERE email = ? AND ativo = 1', [email]);
      if (rows.length) {
        const token = novoToken();
        await pool.query('UPDATE alunos SET token_reset = ?, token_reset_expira = DATE_ADD(NOW(), INTERVAL 2 HOUR) WHERE id = ?', [token, rows[0].id]);
        const link = `${baseUrl(req)}/#redefinir-${token}`;
        // Hora de Brasília no assunto: cada pedido chega como e-mail novo (o Gmail agrupa assuntos iguais na mesma conversa)
        const hora = new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
        const i = idiomaReq(req);
        await mandar(email, txt(i, 'resAssunto', { hora }), MOLDURA(txt(i, 'resTitulo'), txt(i, 'resCorpo'), link, txt(i, 'resBotao'), i), link);
      }
      // Mesma resposta exista ou não a conta (não revela quem está cadastrado)
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/redefinir', async (req: Request, res: Response) => {
    try {
      const token = String(req.body?.token || '');
      const senha = typeof req.body?.senha === 'string' ? req.body.senha : '';
      if (senha.length < 6) return res.status(400).json({ error: 'A senha precisa ter pelo menos 6 caracteres.' });
      const [r] = await pool.query<any>(
        'UPDATE alunos SET senha_hash = ?, token_reset = NULL, token_reset_expira = NULL, email_confirmado = 1 WHERE token_reset = ? AND token_reset IS NOT NULL AND token_reset_expira > NOW()',
        [bcrypt.hashSync(senha, 10), token],
      );
      if (!r.affectedRows) return res.status(400).json({ error: 'Link inválido ou expirado. Peça outro em "Esqueci a senha".' });
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
}

/** Daqui para baixo, toda rota /api exige um token válido; o aluno é relido a cada requisição */
export async function exigirAluno(req: Request, res: Response, next: NextFunction) {
  const id = lerToken(String(req.header('authorization') || '').replace(/^Bearer\s+/i, ''));
  if (!id) return res.status(401).json({ error: 'Sessão expirada. Entre novamente.' });
  try {
    const [rows] = await pool.query<any[]>('SELECT id, nome, email, perfil, objetivo, ativo FROM alunos WHERE id = ?', [id]);
    if (!rows.length || !rows[0].ativo) return res.status(401).json({ error: 'Conta desativada ou inexistente. Entre novamente.' });
    res.locals.aluno = rows[0];
    // Última atividade (monitor "on-line" da Administração); grava no máximo 1 vez por minuto
    await pool.query('UPDATE alunos SET ultimo_acesso = NOW() WHERE id = ? AND (ultimo_acesso IS NULL OR ultimo_acesso < DATE_SUB(NOW(), INTERVAL 1 MINUTE))', [id]);
    next();
  } catch (err: any) {
    res.status(503).json({ error: `Banco indisponível (${err.code || err.message}).` });
  }
}

export function exigirAdmin(_req: Request, res: Response, next: NextFunction) {
  if (!ehAdmin(res.locals.aluno)) return res.status(403).json({ error: 'Apenas administradores.' });
  next();
}

export function exigirProfessor(_req: Request, res: Response, next: NextFunction) {
  if (!ehProfessor(res.locals.aluno)) return res.status(403).json({ error: 'Apenas professores parceiros.' });
  next();
}

/** Troca de senha com a sessão aberta */
export async function trocarSenha(req: Request, res: Response) {
  const atual = typeof req.body?.atual === 'string' ? req.body.atual : '';
  const nova = typeof req.body?.nova === 'string' ? req.body.nova : '';
  if (nova.length < 6) return res.status(400).json({ error: 'A nova senha precisa ter pelo menos 6 caracteres.' });
  const [rows] = await pool.query<any[]>('SELECT senha_hash FROM alunos WHERE id = ?', [res.locals.aluno.id]);
  if (!rows.length || !bcrypt.compareSync(atual, rows[0].senha_hash)) return res.status(400).json({ error: 'Senha atual incorreta.' });
  await pool.query('UPDATE alunos SET senha_hash = ? WHERE id = ?', [bcrypt.hashSync(nova, 10), res.locals.aluno.id]);
  res.json({ ok: true });
}
