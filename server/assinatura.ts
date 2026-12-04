import type { Express, NextFunction, Request, Response } from 'express';
import { pool } from './db.js';
import { baseUrl, ehProfessor } from './auth.js';

/**
 * Assinatura dos alunos pelo Asaas.
 * Assinaturas (mensal, semestral, anual) só no cartão de crédito, pelo Checkout do Asaas (a fatura comum oferece também
 * cartão de débito, que não renova): o aluno informa o cartão lá e as renovações são cobradas nele automaticamente. O "1 mês" avulso é uma cobrança única, paga por Pix, boleto ou cartão.
 * O webhook do Asaas libera o acesso quando o pagamento entra.
 * Regra de acesso: equipe (professor/admin) sempre; aluno com assinatura válida; 14 dias de teste desde o cadastro;
 * depois disso, amostra (parte do conteúdo, 10 questões por dia, sem IA).
 * Sem ASAAS_API_KEY no .env a cobrança fica desligada e todos têm acesso completo.
 */
export const DIAS_TESTE = 14;
export const QUESTOES_DIA_AMOSTRA = 10;

/** Preço em reais; o ciclo é o do Asaas e `meses` é quanto um pagamento libera. "avulso" é cobrança única, sem renovação */
export const PLANOS = {
  avulso: { nome: '1 mês', valor: Number(process.env.PRECO_AVULSO) || 39.9, ciclo: null, meses: 1 },
  mensal: { nome: 'Mensal', valor: Number(process.env.PRECO_MENSAL) || 29.9, ciclo: 'MONTHLY', meses: 1 },
  semestral: { nome: 'Semestral', valor: Number(process.env.PRECO_SEMESTRAL) || 149.4, ciclo: 'SEMIANNUALLY', meses: 6 },
  anual: { nome: 'Anual', valor: Number(process.env.PRECO_ANUAL) || 239.4, ciclo: 'YEARLY', meses: 12 },
} as const;
type Plano = keyof typeof PLANOS;

export const asaasConfigurado = () => !!process.env.ASAAS_API_KEY;
const erro = (msg: string, status = 400) => Object.assign(new Error(msg), { status });

async function asaas(caminho: string, method = 'GET', body?: unknown) {
  const base = process.env.ASAAS_AMBIENTE === 'producao' ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3';
  const chamar = () => fetch(base + caminho, {
    method,
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'odontomemory', access_token: String(process.env.ASAAS_API_KEY) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let r = await chamar();
  // O Asaas às vezes devolve 500 "erro desconhecido" num DELETE que dá certo na segunda tentativa (apagar pode repetir sem risco)
  if (r.status >= 500 && method === 'DELETE') r = await new Promise((ok) => setTimeout(ok, 1500)).then(chamar);
  const d: any = await r.json().catch(() => ({}));
  if (!r.ok) throw erro('Asaas: ' + (d?.errors?.[0]?.description || `erro ${r.status}`), 502);
  return d;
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
  if (!asaasConfigurado()) return { liberado: true, motivo: 'livre' };
  if (ehProfessor(a)) return { liberado: true, motivo: 'equipe' };
  const [[d]] = await pool.query<any[]>(
    `SELECT DATE_FORMAT(DATE_ADD(DATE(criado_em), INTERVAL ${DIAS_TESTE} DAY), '%Y-%m-%d') AS teste_ate, DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS hoje FROM alunos WHERE id = ?`,
    [a.id],
  );
  const [ass] = await pool.query<any[]>(
    `SELECT s.id, s.plano, s.valor, s.status, DATE_FORMAT(s.valido_ate, '%Y-%m-%d') AS valido_ate,
            (SELECT p.fatura_url FROM pagamentos p WHERE p.assinatura_id = s.id AND p.status IN ('PENDING', 'OVERDUE') ORDER BY p.vencimento LIMIT 1) AS fatura_url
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
    if (!res.headersSent) res.status(err.status || 500).json({ error: err.message || 'Erro interno.' });
  }
};

/** Grava (ou atualiza) uma cobrança do Asaas */
async function gravarPagamento(assinaturaId: number, p: any) {
  await pool.query(
    `INSERT INTO pagamentos (assinatura_id, asaas_pagamento_id, valor, status, forma, vencimento, pago_em, fatura_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE valor = VALUES(valor), status = VALUES(status), forma = VALUES(forma), vencimento = VALUES(vencimento),
       pago_em = VALUES(pago_em), fatura_url = VALUES(fatura_url)`,
    [assinaturaId, p.id, p.value, p.status, p.billingType || null, p.dueDate, p.paymentDate || p.clientPaymentDate || null, p.invoiceUrl || null],
  );
}

/** Webhook do Asaas: fica fora da sessão, protegido pelo token configurado no painel do Asaas */
export function registrarWebhookAsaas(app: Express) {
  app.post('/api/asaas/webhook', h(async (req, res) => {
    const esperado = process.env.ASAAS_WEBHOOK_TOKEN;
    if (!esperado || req.header('asaas-access-token') !== esperado) return res.status(401).json({ error: 'Token inválido.' });
    const ev = String(req.body?.event || '');
    const p = req.body?.payment;
    if (p?.id) {
      // Primeira cobrança de uma assinatura paga pelo Checkout: grava o id da assinatura na linha que criou o Checkout
      if (p.subscription && p.checkoutSession) {
        await pool.query('UPDATE assinaturas SET asaas_assinatura_id = ? WHERE asaas_checkout_id = ? AND asaas_assinatura_id IS NULL', [p.subscription, p.checkoutSession]);
      }
      const [r] = p.subscription
        ? await pool.query<any[]>('SELECT id, plano FROM assinaturas WHERE asaas_assinatura_id = ?', [p.subscription])
        : await pool.query<any[]>(
            "SELECT s.id, s.plano FROM pagamentos g JOIN assinaturas s ON s.id = g.assinatura_id WHERE g.asaas_pagamento_id = ? AND s.plano = 'avulso'",
            [p.id],
          );
      if (r.length) {
        const s = r[0];
        await gravarPagamento(s.id, p);
        if (ev === 'PAYMENT_RECEIVED' || ev === 'PAYMENT_CONFIRMED') {
          // Pagamento libera do vencimento até o próximo vencimento (ex.: mensal vencendo 01/12 → válido até 01/01)
          await pool.query(
            `UPDATE assinaturas SET status = IF(status = 'cancelada', 'cancelada', 'ativa'),
               valido_ate = GREATEST(COALESCE(valido_ate, '1900-01-01'), DATE_ADD(?, INTERVAL ? MONTH)) WHERE id = ?`,
            [p.dueDate, PLANOS[s.plano as Plano].meses, s.id],
          );
        } else if (ev === 'PAYMENT_OVERDUE') {
          await pool.query("UPDATE assinaturas SET status = 'atrasada' WHERE id = ? AND status = 'ativa'", [s.id]);
        } else if (ev === 'PAYMENT_REFUNDED' || ev === 'PAYMENT_CHARGEBACK_REQUESTED') {
          // Estorno: corta o período pago por esta cobrança
          await pool.query('UPDATE assinaturas SET valido_ate = LEAST(COALESCE(valido_ate, CURDATE()), DATE_SUB(CURDATE(), INTERVAL 1 DAY)) WHERE id = ?', [s.id]);
        }
      }
    }
    const sub = req.body?.subscription;
    if ((ev === 'SUBSCRIPTION_DELETED' || ev === 'SUBSCRIPTION_INACTIVATED') && sub?.id) {
      await pool.query("UPDATE assinaturas SET status = 'cancelada', cancelado_em = COALESCE(cancelado_em, NOW()) WHERE asaas_assinatura_id = ?", [sub.id]);
    }
    res.json({ ok: true });
  }));
}

export function registrarRotasAssinatura(app: Express) {
  app.get('/api/assinatura', h(async (_req, res) => {
    const a = res.locals.aluno;
    const acesso = await acessoDe(a);
    const [[u]] = await pool.query<any[]>('SELECT cpf FROM alunos WHERE id = ?', [a.id]);
    const [pags] = await pool.query<any[]>(
      `SELECT p.valor, p.status, p.forma, DATE_FORMAT(p.vencimento, '%Y-%m-%d') AS vencimento, DATE_FORMAT(p.pago_em, '%Y-%m-%d') AS pago_em, p.fatura_url
         FROM pagamentos p JOIN assinaturas s ON s.id = p.assinatura_id WHERE s.aluno_id = ? ORDER BY p.vencimento DESC LIMIT 24`,
      [a.id],
    );
    res.json({
      acesso,
      cobranca: asaasConfigurado(),
      planos: Object.entries(PLANOS).map(([id, p]) => ({ id, nome: p.nome, valor: p.valor, meses: p.meses })),
      temCpf: !!u?.cpf,
      pagamentos: pags.map((p) => ({ ...p, valor: Number(p.valor) })),
    });
  }));

  app.post('/api/assinatura', h(async (req, res) => {
    if (!asaasConfigurado()) throw erro('Cobrança não configurada neste servidor.');
    const a = res.locals.aluno;
    const plano = String(req.body?.plano) as Plano;
    if (!PLANOS[plano]) throw erro('Escolha um plano.');
    const acesso = await acessoDe(a);
    const atual = acesso.assinatura;
    // O mês avulso não renova: depois de pago, pode comprar outro mês ou assinar (a cobrança vence no fim do período pago)
    if (atual && atual.plano !== 'avulso' && atual.status !== 'cancelada' && atual.status !== 'pendente') throw erro('Você já tem uma assinatura. Para trocar de plano, cancele a atual.', 409);

    const [[u]] = await pool.query<any[]>('SELECT nome, email, cpf, asaas_cliente_id FROM alunos WHERE id = ?', [a.id]);
    const cpf = u.cpf || String(req.body?.cpf || '').replace(/\D/g, '');
    if (!cpfValido(cpf)) throw erro('Informe um CPF válido.');
    if (!u.cpf) await pool.query('UPDATE alunos SET cpf = ? WHERE id = ?', [cpf, a.id]);
    let cliente = u.asaas_cliente_id;
    if (!cliente) {
      cliente = (await asaas('/customers', 'POST', { name: u.nome, email: u.email, cpfCnpj: cpf, externalReference: String(a.id) })).id;
      await pool.query('UPDATE alunos SET asaas_cliente_id = ? WHERE id = ?', [cliente, a.id]);
    }

    // Trocou de plano antes de pagar: cancela no Asaas a assinatura pendente (ou a cobrança pendente do avulso)
    if (atual && atual.status === 'pendente') {
      const [[old]] = await pool.query<any[]>('SELECT asaas_assinatura_id, asaas_checkout_id FROM assinaturas WHERE id = ?', [atual.id]);
      if (old?.asaas_assinatura_id) await asaas('/subscriptions/' + old.asaas_assinatura_id, 'DELETE').catch(() => null);
      else if (old?.asaas_checkout_id) await asaas(`/checkouts/${old.asaas_checkout_id}/cancel`, 'POST').catch(() => null);
      const [abertas] = await pool.query<any[]>("SELECT asaas_pagamento_id FROM pagamentos WHERE assinatura_id = ? AND status IN ('PENDING', 'OVERDUE')", [atual.id]);
      if (!old?.asaas_assinatura_id) for (const g of abertas) await asaas('/payments/' + g.asaas_pagamento_id, 'DELETE').catch(() => null);
      await pool.query("UPDATE assinaturas SET status = 'cancelada', cancelado_em = NOW() WHERE id = ?", [atual.id]);
    }

    const P = PLANOS[plano];
    // Primeira cobrança vence hoje; ainda no teste ou com período já pago, vence quando ele acabar (não perde dias)
    const vence = [acesso.hoje!, acesso.teste_ate!, acesso.pago_ate || ''].sort().pop()!;
    if (!P.ciclo) {
      // 1 mês avulso: uma cobrança só, sem assinatura no Asaas
      const pag = await asaas('/payments', 'POST', {
        customer: cliente, billingType: 'UNDEFINED', value: P.valor, dueDate: vence,
        description: `ODONTOmemory - ${P.nome} (sem renovação)`, externalReference: String(a.id),
      });
      const [ins] = await pool.query<any>("INSERT INTO assinaturas (aluno_id, plano, valor, status) VALUES (?, 'avulso', ?, 'pendente')", [a.id, P.valor]);
      await gravarPagamento(ins.insertId, pag);
      // A fatura aberta logo após criar a cobrança pode vir sem o Pix (o QR Code ainda não existe); pedir o QR antes garante a opção
      await asaas(`/payments/${pag.id}/pixQrCode`).catch(() => null);
      return res.json({ fatura_url: pag.invoiceUrl || null });
    }
    // Assinatura pelo Checkout do Asaas: só cartão de crédito (a fatura comum também oferece débito, que não renova).
    // A assinatura só nasce no Asaas quando o aluno paga; o webhook liga ela a esta linha pelo checkoutSession.
    // O Asaas recusa "localhost" no callback (aceita 127.0.0.1): só faz diferença rodando local
    const volta = baseUrl(req).replace('//localhost', '//127.0.0.1') + '/#assinatura';
    const ck = await asaas('/checkouts', 'POST', {
      billingTypes: ['CREDIT_CARD'], chargeTypes: ['RECURRENT'], minutesToExpire: 1440, externalReference: String(a.id),
      callback: { successUrl: volta, cancelUrl: volta, expiredUrl: volta },
      items: [{ name: `Plano ${P.nome}`, description: `ODONTOmemory - plano ${P.nome}`, quantity: 1, value: P.valor }],
      subscription: { cycle: P.ciclo, nextDueDate: vence },
    });
    await pool.query(
      "INSERT INTO assinaturas (aluno_id, plano, valor, status, asaas_checkout_id) VALUES (?, ?, ?, 'pendente', ?)",
      [a.id, plano, P.valor, ck.id],
    );
    res.json({ fatura_url: ck.link });
  }));

  app.post('/api/assinatura/cancelar', h(async (_req, res) => {
    const a = res.locals.aluno;
    const [r] = await pool.query<any[]>(
      "SELECT id, asaas_assinatura_id FROM assinaturas WHERE aluno_id = ? AND status <> 'cancelada' AND plano <> 'avulso' ORDER BY id DESC LIMIT 1",
      [a.id],
    );
    if (!r.length) throw erro('Nenhuma assinatura para cancelar.', 404);
    if (r[0].asaas_assinatura_id) await asaas('/subscriptions/' + r[0].asaas_assinatura_id, 'DELETE');
    await pool.query("UPDATE assinaturas SET status = 'cancelada', cancelado_em = NOW() WHERE id = ?", [r[0].id]);
    res.json({ ok: true });
  }));
}
