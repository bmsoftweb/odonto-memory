import express from 'express';
import type { Express, NextFunction, Request, Response } from 'express';
import Stripe from 'stripe';
import { pool } from './db.js';
import { baseUrl, ehProfessor } from './auth.js';
import { idiomaReq } from './traducao.js';

/**
 * Assinatura dos alunos pelo Stripe, sempre pago na página do Stripe (Checkout).
 * Assinaturas (mensal, semestral, anual) só no cartão, com renovação automática. O "1 mês" avulso é um pagamento único,
 * nas formas da configuração STRIPE_CONFIG_AVULSO (cartão, boleto e Pix).
 * O webhook do Stripe libera o acesso quando o pagamento entra.
 * Regra de acesso: equipe (professor/admin) sempre; aluno com assinatura válida; 7 dias de teste desde o cadastro (14 para quem se cadastrou antes de TESTE_7_DIAS_DESDE);
 * depois disso, amostra (parte do conteúdo, 10 questões por dia, sem IA).
 * Sem STRIPE_SECRET_KEY no .env a cobrança fica desligada e todos têm acesso completo.
 */
export const DIAS_TESTE = 7;
/** Cadastros anteriores a este instante (Brasília) mantêm os 14 dias de teste da época */
const TESTE_7_DIAS_DESDE = '2026-12-10 08:35:00';
/** Expressão SQL com o último dia do teste (exclusive), para a coluna criado_em informada */
export const fimTesteSql = (col: string) =>
  `DATE_FORMAT(DATE_ADD(DATE(${col}), INTERVAL IF(${col} < '${TESTE_7_DIAS_DESDE}', 14, ${DIAS_TESTE}) DAY), '%Y-%m-%d')`;
export const QUESTOES_DIA_AMOSTRA = 10;

/** Preço em reais; `meses` é quanto um pagamento libera. "avulso" é cobrança única, sem renovação */
export const PLANOS = {
  avulso: { nome: '1 mês', valor: Number(process.env.PRECO_AVULSO) || 39.9, meses: 1 },
  mensal: { nome: 'Mensal', valor: Number(process.env.PRECO_MENSAL) || 29.9, meses: 1 },
  semestral: { nome: 'Semestral', valor: Number(process.env.PRECO_SEMESTRAL) || 149.4, meses: 6 },
  anual: { nome: 'Anual', valor: Number(process.env.PRECO_ANUAL) || 239.4, meses: 12 },
} as const;
type Plano = keyof typeof PLANOS;

export const cobrancaConfigurada = () => !!process.env.STRIPE_SECRET_KEY;
const erro = (msg: string, status = 400) => Object.assign(new Error(msg), { status });

let cliente: Stripe | null = null;
const stripe = () => (cliente ??= new Stripe(String(process.env.STRIPE_SECRET_KEY)));

/** Data (aaaa-mm-dd) em Brasília de um instante Unix do Stripe */
const diaBrasilia = (unix: number) => new Date((unix - 3 * 3600) * 1000).toISOString().slice(0, 10);

/**
 * Quando cobrar a primeira vez, para o aluno não perder os dias que já tem (teste ou período pago) até `vence`.
 * O Stripe só adia a cobrança com 48 h ou mais de antecedência; abaixo disso cobra na hora e os dias que faltam somam na validade.
 */
export function primeiraCobranca(vence: string, hoje: string, agora: number): { trial_end?: number; dias: number } {
  const trial_end = Date.parse(vence + 'T12:00:00-03:00') / 1000;
  if (trial_end >= agora + 49 * 3600) return { trial_end, dias: 0 };
  return { dias: Math.max(0, Math.round((Date.parse(vence) - Date.parse(hoje)) / 86400000)) };
}

export function cpfValido(c: string) {
  if (!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
  for (const n of [9, 10]) {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
    if (((s * 10) % 11) % 10 !== Number(c[n])) return false;
  }
  return true;
}

export type Acesso = {
  liberado: boolean;
  motivo: 'livre' | 'equipe' | 'assinatura' | 'teste' | 'amostra';
  teste_ate?: string;
  hoje?: string;
  assinatura?: any;
  /** Último dia já pago, somando todas as assinaturas (a cancelada continua valendo até o fim do período) */
  pago_ate?: string | null;
};

/** Situação de acesso do aluno (lida a cada requisição que precisa dela) */
export async function acessoDe(a: any): Promise<Acesso> {
  if (!cobrancaConfigurada()) return { liberado: true, motivo: 'livre' };
  if (ehProfessor(a)) return { liberado: true, motivo: 'equipe' };
  const [[d]] = await pool.query<any[]>(
    `SELECT ${fimTesteSql('criado_em')} AS teste_ate, DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS hoje FROM alunos WHERE id = ?`,
    [a.id],
  );
  const [ass] = await pool.query<any[]>(
    `SELECT s.id, s.plano, s.valor, s.status, DATE_FORMAT(s.valido_ate, '%Y-%m-%d') AS valido_ate,
            (SELECT p.fatura_url FROM pagamentos p WHERE p.assinatura_id = s.id AND p.stripe_pagamento_id IS NOT NULL AND p.status IN ('PENDING', 'OVERDUE') ORDER BY p.vencimento LIMIT 1) AS fatura_url
       FROM assinaturas s WHERE s.aluno_id = ? ORDER BY s.id DESC LIMIT 1`,
    [a.id],
  );
  const s = ass[0] ? { ...ass[0], valor: Number(ass[0].valor) } : null;
  // Período pago de qualquer assinatura (a cancelada continua valendo; quem reassina não perde o que já pagou)
  const [[pg]] = await pool.query<any[]>("SELECT DATE_FORMAT(MAX(valido_ate), '%Y-%m-%d') AS ate FROM assinaturas WHERE aluno_id = ?", [a.id]);
  const pago_ate = pg.ate && pg.ate >= d.hoje ? pg.ate : null;
  const base = { teste_ate: d.teste_ate, hoje: d.hoje, assinatura: s, pago_ate };
  if (pago_ate) return { liberado: true, motivo: 'assinatura', ...base };
  if (d.hoje < d.teste_ate) return { liberado: true, motivo: 'teste', ...base };
  return { liberado: false, motivo: 'amostra', ...base };
}

/** Rotas que só o acesso completo usa (IA) */
export async function exigirAcesso(_req: Request, res: Response, next: NextFunction) {
  try {
    if ((await acessoDe(res.locals.aluno)).liberado) return next();
    res.status(402).json({ error: 'Recurso para assinantes. Assine para liberar.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

type Rota = (req: Request, res: Response) => Promise<unknown>;
const h = (fn: Rota) => async (req: Request, res: Response) => {
  try {
    await fn(req, res);
  } catch (err: any) {
    if (res.headersSent) return;
    if (err instanceof Stripe.errors.StripeError) {
      console.error('Stripe:', err.message);
      return void res.status(502).json({ error: 'Não foi possível falar com o Stripe. Tente de novo em instantes.' });
    }
    res.status(err.status || 500).json({ error: err.message || 'Erro interno.' });
  }
};

type Pagamento = { id: string; valor: number; status: 'PENDING' | 'RECEIVED' | 'OVERDUE'; forma: string | null; vencimento: string; pago_em: string | null; url: string | null };

/** Grava (ou atualiza) um pagamento. O estornado não volta a pago se o Stripe repetir um aviso antigo */
async function gravarPagamento(assinaturaId: number, p: Pagamento) {
  await pool.query(
    `INSERT INTO pagamentos (assinatura_id, stripe_pagamento_id, valor, status, forma, vencimento, pago_em, fatura_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE valor = VALUES(valor), status = IF(status = 'REFUNDED', status, VALUES(status)), forma = VALUES(forma),
       vencimento = VALUES(vencimento), pago_em = VALUES(pago_em), fatura_url = VALUES(fatura_url)`,
    [assinaturaId, p.id, p.valor, p.status, p.forma, p.vencimento, p.pago_em, p.url],
  );
}

const estornado = async (pagamentoId: string) => {
  const [r] = await pool.query<any[]>("SELECT id FROM pagamentos WHERE stripe_pagamento_id = ? AND status = 'REFUNDED'", [pagamentoId]);
  return r.length > 0;
};

/** Pagamento entrou: libera até a data (nunca encurta o que já estava liberado) */
const liberar = (assinaturaId: number, ate: string, dias = 0, meses = 0) => pool.query(
  `UPDATE assinaturas SET status = IF(status = 'cancelada', 'cancelada', 'ativa'),
     valido_ate = GREATEST(COALESCE(valido_ate, '1900-01-01'), DATE_ADD(DATE_ADD(?, INTERVAL ? MONTH), INTERVAL ? DAY)) WHERE id = ?`,
  [ate, meses, dias, assinaturaId],
);

const idDe = (x: string | { id: string } | null | undefined) => (typeof x === 'string' ? x : x?.id) || null;

/** Linha de assinaturas gravada nos metadados; null se for de outro sistema na mesma conta do Stripe */
async function linhaDe(meta: Stripe.Metadata | null | undefined): Promise<number | null> {
  if (meta?.app !== 'odontomemory') return null;
  const [r] = await pool.query<any[]>('SELECT id FROM assinaturas WHERE id = ?', [Number(meta.assinatura_id) || 0]);
  return r[0]?.id ?? null;
}

/** Checkout concluído (ou boleto pago/vencido depois) */
async function aoConcluirCheckout(sessaoId: string, quando: number, falhou: boolean) {
  const s = await stripe().checkout.sessions.retrieve(sessaoId);
  const id = await linhaDe(s.metadata);
  if (!id) return;
  if (s.mode === 'subscription') {
    const subId = idDe(s.subscription);
    await pool.query('UPDATE assinaturas SET stripe_assinatura_id = ? WHERE id = ?', [subId, id]);
    // O cartão passa a ser o padrão do cliente, não o da assinatura: assim o "Trocar cartão" vale para as renovações
    const sub = subId ? await stripe().subscriptions.retrieve(subId) : null;
    const cartao = idDe(sub?.default_payment_method);
    if (sub && cartao) {
      await stripe().customers.update(idDe(sub.customer)!, { invoice_settings: { default_payment_method: cartao } });
      await stripe().subscriptions.update(sub.id, { default_payment_method: '' });
    }
    return; // a validade vem da fatura (invoice.paid)
  }
  const piId = idDe(s.payment_intent);
  const pi = piId ? await stripe().paymentIntents.retrieve(piId, { expand: ['payment_method', 'latest_charge'] }) : null;
  const pago = s.payment_status === 'paid';
  const tipo = (pi?.payment_method as Stripe.PaymentMethod | null)?.type;
  const dia = diaBrasilia(quando);
  if (await estornado(s.id)) return;
  await gravarPagamento(id, {
    id: s.id, valor: (s.amount_total || 0) / 100, status: pago ? 'RECEIVED' : falhou ? 'OVERDUE' : 'PENDING',
    forma: tipo === 'pix' ? 'PIX' : tipo === 'boleto' ? 'BOLETO' : tipo ? 'CREDIT_CARD' : null,
    vencimento: diaBrasilia(s.created), pago_em: pago ? dia : null,
    url: pago ? (pi?.latest_charge as Stripe.Charge | null)?.receipt_url || null : falhou ? null : pi?.next_action?.boleto_display_details?.hosted_voucher_url || null,
  });
  // O mês começa no fim do teste ou do período já pago; boleto pago depois disso conta do dia do pagamento
  if (pago) await liberar(id, [dia, s.metadata?.vence || ''].sort().pop()!, 0, PLANOS.avulso.meses);
}

/** Fatura da assinatura paga ou recusada. A de R$ 0,00 (cobrança adiada) só leva a validade até a primeira cobrança */
async function aoMudarFatura(faturaId: string) {
  const inv = await stripe().invoices.retrieve(faturaId);
  const det = inv.parent?.subscription_details;
  const id = await linhaDe(det?.metadata);
  if (!id || !det || (await estornado(faturaId))) return;
  const pago = inv.status === 'paid';
  if (!pago && inv.status !== 'open') return;
  if (inv.total > 0) {
    await gravarPagamento(id, {
      id: faturaId, valor: inv.total / 100, status: pago ? 'RECEIVED' : 'OVERDUE', forma: 'CREDIT_CARD', vencimento: diaBrasilia(inv.created),
      pago_em: pago ? diaBrasilia(inv.status_transitions.paid_at || inv.created) : null, url: inv.hosted_invoice_url || null,
    });
  }
  if (pago) {
    await pool.query('UPDATE assinaturas SET stripe_assinatura_id = ? WHERE id = ?', [idDe(det.subscription), id]);
    await liberar(id, diaBrasilia(Math.max(...inv.lines.data.map((l) => l.period.end))), Number(det.metadata?.dias) || 0);
  } else {
    await pool.query("UPDATE assinaturas SET status = 'atrasada' WHERE id = ? AND status = 'ativa'", [id]);
  }
}

/** Estorno total ou contestação: corta o período pago */
async function aoEstornar(piId: string | null) {
  if (!piId) return;
  const fatura = (await stripe().invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: piId }, limit: 1 })).data[0];
  const pagId = fatura ? idDe(fatura.invoice) : (await stripe().checkout.sessions.list({ payment_intent: piId, limit: 1 })).data[0]?.id;
  const [r] = await pool.query<any[]>("SELECT id, assinatura_id FROM pagamentos WHERE stripe_pagamento_id = ? AND status <> 'REFUNDED'", [pagId || '']);
  if (!r.length) return;
  await pool.query('UPDATE assinaturas SET valido_ate = LEAST(COALESCE(valido_ate, CURDATE()), DATE_SUB(CURDATE(), INTERVAL 1 DAY)) WHERE id = ?', [r[0].assinatura_id]);
  await pool.query("UPDATE pagamentos SET status = 'REFUNDED' WHERE id = ?", [r[0].id]);
}

/** Webhook do Stripe: fica fora da sessão e antes do express.json (a assinatura é conferida no corpo cru) */
export function registrarWebhookStripe(app: Express) {
  app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const segredo = process.env.STRIPE_WEBHOOK_SECRET;
    if (!segredo || !cobrancaConfigurada()) return void res.status(503).json({ error: 'Webhook não configurado.' });
    let ev: Stripe.Event;
    try {
      ev = stripe().webhooks.constructEvent(req.body, String(req.header('stripe-signature') || ''), segredo);
    } catch {
      return void res.status(400).json({ error: 'Assinatura inválida.' });
    }
    try {
      // Do aviso só se usa o id: o estado atual vem da API (os avisos podem chegar repetidos ou fora de ordem)
      switch (ev.type) {
        case 'checkout.session.completed':
        case 'checkout.session.async_payment_succeeded':
        case 'checkout.session.async_payment_failed':
          await aoConcluirCheckout(ev.data.object.id, ev.created, ev.type === 'checkout.session.async_payment_failed');
          break;
        case 'invoice.paid':
        case 'invoice.payment_failed':
          if (ev.data.object.id) await aoMudarFatura(ev.data.object.id);
          break;
        case 'customer.subscription.deleted':
          await pool.query("UPDATE assinaturas SET status = 'cancelada', cancelado_em = COALESCE(cancelado_em, NOW()) WHERE stripe_assinatura_id = ?", [ev.data.object.id]);
          break;
        case 'charge.refunded':
          if (ev.data.object.refunded) await aoEstornar(idDe(ev.data.object.payment_intent));
          break;
        case 'charge.dispute.created':
          await aoEstornar(idDe(ev.data.object.payment_intent));
          break;
      }
      res.json({ ok: true });
    } catch (err: any) {
      // 500 faz o Stripe tentar de novo mais tarde
      console.error('Webhook do Stripe:', err);
      res.status(500).json({ error: 'Erro ao processar o aviso.' });
    }
  });
}

/** Cliente do aluno no Stripe; cria se não existir (ou se o gravado for do ambiente de teste e a chave, de produção) */
async function clienteDe(alunoId: number): Promise<string> {
  const [[u]] = await pool.query<any[]>('SELECT nome, email, stripe_cliente_id FROM alunos WHERE id = ?', [alunoId]);
  if (u.stripe_cliente_id) {
    const c = await stripe().customers.retrieve(u.stripe_cliente_id).catch(ignorarInexistente);
    if (c && !c.deleted) return c.id;
  }
  const novo = await stripe().customers.create({ name: u.nome, email: u.email, metadata: { app: 'odontomemory', aluno_id: String(alunoId) } });
  await pool.query('UPDATE alunos SET stripe_cliente_id = ? WHERE id = ?', [novo.id, alunoId]);
  return novo.id;
}

const ignorarInexistente = (err: any) => {
  if (err?.code === 'resource_missing') return null;
  throw err;
};

/** Desiste do Checkout anterior que não foi pago. Se ele já foi pago e o aviso ainda não chegou, não deixa cobrar duas vezes */
async function descartarCheckout(sessaoId: string) {
  const s = await stripe().checkout.sessions.retrieve(sessaoId).catch(ignorarInexistente);
  if (!s) return;
  if (s.status === 'open') await stripe().checkout.sessions.expire(s.id);
  else if (s.status === 'complete') {
    if (s.mode === 'subscription' || s.payment_status === 'paid') throw erro('Seu pagamento já foi recebido e está sendo confirmado. Atualize a página em instantes.', 409);
    const pi = idDe(s.payment_intent);
    if (pi) await stripe().paymentIntents.cancel(pi).catch(() => null); // boleto emitido e não pago (o vencido já não pode ser cancelado)
  }
}

export function registrarRotasAssinatura(app: Express) {
  app.get('/api/assinatura', h(async (_req, res) => {
    const a = res.locals.aluno;
    const acesso = await acessoDe(a);
    const [pags] = await pool.query<any[]>(
      `SELECT p.valor, p.status, p.forma, DATE_FORMAT(p.vencimento, '%Y-%m-%d') AS vencimento, DATE_FORMAT(p.pago_em, '%Y-%m-%d') AS pago_em, p.fatura_url
         FROM pagamentos p JOIN assinaturas s ON s.id = p.assinatura_id WHERE s.aluno_id = ? ORDER BY p.vencimento DESC LIMIT 24`,
      [a.id],
    );
    res.json({
      acesso,
      cobranca: cobrancaConfigurada(),
      planos: Object.entries(PLANOS).map(([id, p]) => ({ id, nome: p.nome, valor: p.valor, meses: p.meses })),
      pagamentos: pags.map((p) => ({ ...p, valor: Number(p.valor) })),
    });
  }));

  app.post('/api/assinatura', h(async (req, res) => {
    if (!cobrancaConfigurada()) throw erro('Cobrança não configurada neste servidor.');
    const a = res.locals.aluno;
    const plano = String(req.body?.plano) as Plano;
    if (!PLANOS[plano]) throw erro('Escolha um plano.');
    const acesso = await acessoDe(a);
    const atual = acesso.assinatura;
    // O mês avulso não renova: depois de pago, pode comprar outro mês ou assinar (o novo período começa no fim do já pago)
    if (atual && atual.plano !== 'avulso' && atual.status !== 'cancelada' && atual.status !== 'pendente') throw erro('Você já tem uma assinatura. Para trocar de plano, cancele a atual.', 409);

    // Trocou de plano antes de pagar: descarta o Checkout pendente
    if (atual && atual.status === 'pendente') {
      const [[old]] = await pool.query<any[]>('SELECT stripe_checkout_id FROM assinaturas WHERE id = ?', [atual.id]);
      if (old?.stripe_checkout_id) await descartarCheckout(old.stripe_checkout_id);
      await pool.query("UPDATE assinaturas SET status = 'cancelada', cancelado_em = NOW() WHERE id = ?", [atual.id]);
    }

    const P = PLANOS[plano];
    const customer = await clienteDe(a.id);
    // Ainda no teste ou com período já pago, o novo período começa quando ele acabar (não perde dias)
    const vence = [acesso.hoje!, acesso.teste_ate!, acesso.pago_ate || ''].sort().pop()!;
    const idioma = idiomaReq(req);
    const volta = baseUrl(req) + '/#assinatura';
    // A linha nasce antes do Checkout: o id dela vai nos metadados e é por ele que o webhook a encontra
    const [ins] = await pool.query<any>("INSERT INTO assinaturas (aluno_id, plano, valor, status) VALUES (?, ?, ?, 'pendente')", [a.id, plano, P.valor]);
    const metadata: Record<string, string> = { app: 'odontomemory', assinatura_id: String(ins.insertId), vence };
    const preco = { currency: 'brl', unit_amount: Math.round(P.valor * 100), product_data: { name: `ODONTOmemory - ${P.nome}` } };
    const comum = { customer, success_url: volta, cancel_url: volta, locale: idioma === 'en' ? 'en' : idioma === 'es' ? 'es' : 'pt-BR' } as const;
    let ck: Stripe.Checkout.Session;
    try {
      if (plano === 'avulso') {
        // Cartão, boleto e Pix ficam numa configuração própria: a padrão da conta (só cartão) vale para o "Trocar cartão" e os outros sistemas
        const config = process.env.STRIPE_CONFIG_AVULSO;
        ck = await stripe().checkout.sessions.create({
          ...comum, mode: 'payment', metadata, line_items: [{ quantity: 1, price_data: preco }], ...(config ? { payment_method_configuration: config } : {}),
        });
      } else {
        const { trial_end, dias } = primeiraCobranca(vence, acesso.hoje!, Date.now() / 1000);
        ck = await stripe().checkout.sessions.create({
          ...comum, mode: 'subscription', allowed_payment_method_types: ['card'], metadata,
          line_items: [{ quantity: 1, price_data: { ...preco, recurring: { interval: 'month', interval_count: P.meses } } }],
          subscription_data: { metadata: { ...metadata, dias: String(dias) }, ...(trial_end ? { trial_end } : {}) },
        });
      }
    } catch (err) {
      await pool.query('DELETE FROM assinaturas WHERE id = ?', [ins.insertId]);
      throw err;
    }
    await pool.query('UPDATE assinaturas SET stripe_checkout_id = ? WHERE id = ?', [ck.id, ins.insertId]);
    res.json({ fatura_url: ck.url });
  }));

  /** Página do Stripe para trocar o cartão da assinatura */
  app.post('/api/assinatura/cartao', h(async (req, res) => {
    if (!cobrancaConfigurada()) throw erro('Cobrança não configurada neste servidor.');
    const portal = await stripe().billingPortal.sessions.create({
      customer: await clienteDe(res.locals.aluno.id), return_url: baseUrl(req) + '/#assinatura', flow_data: { type: 'payment_method_update' },
    });
    res.json({ url: portal.url });
  }));

  app.post('/api/assinatura/cancelar', h(async (_req, res) => {
    const a = res.locals.aluno;
    const [r] = await pool.query<any[]>(
      "SELECT id, stripe_assinatura_id FROM assinaturas WHERE aluno_id = ? AND status <> 'cancelada' AND plano <> 'avulso' ORDER BY id DESC LIMIT 1",
      [a.id],
    );
    if (!r.length) throw erro('Nenhuma assinatura para cancelar.', 404);
    if (r[0].stripe_assinatura_id) await stripe().subscriptions.cancel(r[0].stripe_assinatura_id).catch(ignorarInexistente);
    await pool.query("UPDATE assinaturas SET status = 'cancelada', cancelado_em = NOW() WHERE id = ?", [r[0].id]);
    res.json({ ok: true });
  }));
}
