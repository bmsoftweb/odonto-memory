// Confere a cobrança com Stripe e banco simulados (não acessa nenhum dos dois). Uso: npx tsx scripts/testar-stripe.ts
import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import type { AddressInfo } from 'node:net';

Object.assign(process.env, { STRIPE_SECRET_KEY: 'sk_test_simulado', STRIPE_WEBHOOK_SECRET: 'whsec_simulado', APP_URL: 'http://localhost' });

// Stripe simulado: responde conforme o caminho e guarda o que recebeu
const respostas: Record<string, any> = {};
const chamadas: { rota: string; corpo: URLSearchParams }[] = [];
const falso = http.createServer((req, res) => {
  let b = '';
  req.on('data', (c) => (b += c)).on('end', () => {
    const rota = `${req.method} ${req.url!.split('?')[0]}`;
    chamadas.push({ rota, corpo: new URLSearchParams(b) });
    const r = respostas[rota];
    res.writeHead(r ? 200 : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(r || { error: { type: 'invalid_request_error', code: 'resource_missing', message: rota } }));
  });
});
await new Promise<void>((ok) => falso.listen(0, '127.0.0.1', ok));
(https as any).request = (o: any) => {
  assert.equal(o.host, 'api.stripe.com');
  const r = http.request({ method: o.method, path: o.path, headers: o.headers, host: '127.0.0.1', port: (falso.address() as AddressInfo).port, agent: false });
  r.on('socket', (s) => s.once('connect', () => s.emit('secureConnect')));
  return r;
};
syncBuiltinESMExports();

const { default: express } = await import('express');
const { default: Stripe } = await import('stripe');
const { pool } = await import('../server/db.js');
const { primeiraCobranca, registrarWebhookStripe, registrarRotasAssinatura } = await import('../server/assinatura.js');

// Banco simulado
let sql: { q: string; p: any[] }[] = [];
let estornado = false;
let testeAte = '2026-12-20';
(pool as any).query = async (q: string, p: any[] = []) => {
  sql.push({ q, p });
  if (q.startsWith('INSERT INTO assinaturas')) return [{ insertId: 7 }];
  if (q.includes('AS teste_ate')) return [[{ teste_ate: testeAte, hoje: '2026-12-08' }]];
  if (q.includes('MAX(valido_ate)')) return [[{ ate: null }]];
  if (q.startsWith('SELECT nome')) return [[{ nome: 'Teste', email: 't@exemplo.com', stripe_cliente_id: null }]];
  if (q.startsWith('SELECT id FROM assinaturas')) return [p[0] === 7 ? [{ id: 7 }] : []];
  if (q.includes("AND status = 'REFUNDED'")) return [estornado ? [{ id: 1 }] : []];
  if (q.includes("status <> 'REFUNDED'")) return [[{ id: 1, assinatura_id: 7 }]];
  return [[]];
};
const gravou = (t: string) => sql.find((s) => s.q.includes(t))?.p;

const app = express();
registrarWebhookStripe(app);
app.use(express.json());
app.use((_q, r, n) => { r.locals.aluno = { id: 3, email: 't@exemplo.com', perfil: 'aluno' }; n(); });
registrarRotasAssinatura(app);
const srv = app.listen(0);
const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
const unix = (d: string) => Date.parse(d + 'T12:00:00-03:00') / 1000;
async function avisar(type: string, object: any, segredo = 'whsec_simulado') {
  sql = []; chamadas.length = 0;
  const payload = JSON.stringify({ id: 'evt', object: 'event', type, created: unix('2026-12-08'), data: { object } });
  const header = new Stripe('x').webhooks.generateTestHeaderString({ payload, secret: segredo });
  return (await fetch(base + '/api/stripe/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'stripe-signature': header }, body: payload })).status;
}
const assinar = async (plano: string) => {
  sql = []; chamadas.length = 0;
  const r = await fetch(base + '/api/assinatura', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plano }) });
  assert.equal(r.status, 200, await r.clone().text());
  assert.equal((await r.json()).fatura_url, 'https://checkout');
  return chamadas.find((c) => c.rota === 'POST /v1/checkout/sessions')!.corpo;
};

// Primeira cobrança: adiada com folga de 48 h; perto do fim, na hora e somando os dias
assert.deepEqual(primeiraCobranca('2026-12-20', '2026-12-08', unix('2026-12-08')), { trial_end: unix('2026-12-20'), dias: 0 });
assert.deepEqual(primeiraCobranca('2026-12-10', '2026-12-08', unix('2026-12-08')), { dias: 2 });
assert.deepEqual(primeiraCobranca('2026-12-08', '2026-12-08', unix('2026-12-08')), { dias: 0 });

// Criação do Checkout
respostas['POST /v1/customers'] = { id: 'cus_1' };
respostas['POST /v1/checkout/sessions'] = { id: 'cs_1', url: 'https://checkout' };
testeAte = '2099-12-20';
let c = await assinar('semestral');
assert.equal(c.get('line_items[0][price_data][unit_amount]'), String(Math.round((Number(process.env.PRECO_SEMESTRAL) || 149.4) * 100)));
assert.equal(c.get('line_items[0][price_data][recurring][interval_count]'), '6');
assert.equal(c.get('allowed_payment_method_types[0]'), 'card');
assert.equal(c.get('subscription_data[metadata][assinatura_id]'), '7');
assert.equal(c.get('subscription_data[trial_end]'), String(unix('2099-12-20')));
c = await assinar('avulso');
assert.equal(c.get('mode'), 'payment');
assert.equal(c.get('allowed_payment_method_types[0]'), null);

// Webhook: assinatura errada não passa
assert.equal(await avisar('invoice.paid', { id: 'in_1' }, 'whsec_errado'), 400);
assert.equal(sql.length, 0);

// Renovação paga: grava R$ 29,90 e libera até o fim do período
const meta = { app: 'odontomemory', assinatura_id: '7', vence: '2026-12-20', dias: '2' };
const fatura = {
  id: 'in_1', status: 'paid', total: 2990, created: unix('2026-12-08'), hosted_invoice_url: 'u', status_transitions: { paid_at: unix('2026-12-08') },
  lines: { data: [{ period: { end: unix('2027-01-08') } }] }, parent: { subscription_details: { metadata: meta, subscription: 'sub_1' } },
};
respostas['GET /v1/invoices/in_1'] = fatura;
assert.equal(await avisar('invoice.paid', { id: 'in_1' }), 200);
assert.deepEqual(gravou('INSERT INTO pagamentos')!.slice(0, 4), [7, 'in_1', 29.9, 'RECEIVED']);
assert.deepEqual(gravou('valido_ate = GREATEST'), ['2027-01-08', 0, 2, 7]);
// Aviso antigo repetido depois do estorno não libera de novo
estornado = true;
await avisar('invoice.paid', { id: 'in_1' });
assert.equal(gravou('valido_ate = GREATEST'), undefined);
estornado = false;
// Fatura de R$ 0,00 (cobrança adiada): libera sem gravar pagamento
respostas['GET /v1/invoices/in_1'] = { ...fatura, total: 0 };
await avisar('invoice.paid', { id: 'in_1' });
assert.equal(gravou('INSERT INTO pagamentos'), undefined);
assert.ok(gravou('valido_ate = GREATEST'));
// Cartão recusado na renovação
respostas['GET /v1/invoices/in_1'] = { ...fatura, status: 'open' };
await avisar('invoice.payment_failed', { id: 'in_1' });
assert.equal(gravou('INSERT INTO pagamentos')![3], 'OVERDUE');
assert.ok(gravou("status = 'atrasada'"));
assert.equal(gravou('valido_ate = GREATEST'), undefined);
// Outro sistema na mesma conta do Stripe
respostas['GET /v1/invoices/in_1'] = { ...fatura, parent: { subscription_details: { metadata: { rede_id: '7' }, subscription: 'sub_9' } } };
assert.equal(await avisar('invoice.paid', { id: 'in_1' }), 200);
assert.equal(sql.length, 0);

// Avulso no boleto: emitido não libera; pago libera 1 mês a partir do fim do teste
const sessao = { id: 'cs_1', mode: 'payment', payment_status: 'unpaid', payment_intent: 'pi_1', amount_total: 3990, created: unix('2026-12-08'), metadata: meta };
respostas['GET /v1/checkout/sessions/cs_1'] = sessao;
respostas['GET /v1/payment_intents/pi_1'] = { id: 'pi_1', payment_method: { type: 'boleto' }, next_action: { boleto_display_details: { hosted_voucher_url: 'boleto' } } };
await avisar('checkout.session.completed', { id: 'cs_1' });
assert.deepEqual(gravou('INSERT INTO pagamentos'), [7, 'cs_1', 39.9, 'PENDING', 'BOLETO', '2026-12-08', null, 'boleto']);
assert.equal(gravou('valido_ate = GREATEST'), undefined);
respostas['GET /v1/checkout/sessions/cs_1'] = { ...sessao, payment_status: 'paid' };
await avisar('checkout.session.async_payment_succeeded', { id: 'cs_1' });
assert.deepEqual(gravou('valido_ate = GREATEST'), ['2026-12-20', 1, 0, 7]);

// Assinatura concluída: o cartão vira o padrão do cliente
respostas['GET /v1/checkout/sessions/cs_1'] = { ...sessao, mode: 'subscription', subscription: 'sub_1' };
respostas['GET /v1/subscriptions/sub_1'] = respostas['POST /v1/subscriptions/sub_1'] = { id: 'sub_1', customer: 'cus_1', default_payment_method: 'pm_1' };
respostas['POST /v1/customers/cus_1'] = { id: 'cus_1' };
assert.equal(await avisar('checkout.session.completed', { id: 'cs_1' }), 200);
assert.equal(chamadas.find((x) => x.rota === 'POST /v1/customers/cus_1')!.corpo.get('invoice_settings[default_payment_method]'), 'pm_1');

// Estorno: só o total corta o acesso
respostas['GET /v1/invoice_payments'] = { object: 'list', data: [{ invoice: 'in_1' }] };
await avisar('charge.refunded', { refunded: false, payment_intent: 'pi_1' });
assert.equal(sql.length, 0);
await avisar('charge.refunded', { refunded: true, payment_intent: 'pi_1' });
assert.deepEqual(gravou("SET status = 'REFUNDED'"), [1]);

console.log('Cobrança Stripe: tudo certo.');
process.exit(0);
