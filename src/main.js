import { t, idioma, setIdioma, loc, IDIOMAS } from './i18n.js';
{

'use strict';
let C = { disciplinas: [], questoes: [], decks: [], resumos: [], pilulas: [] };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/g, '<img class="qimg" src="$1" alt="' + t('Figura da questão') + '" loading="lazy">').replace(/\n/g, '<br>');
// Texto puro para listas: figura vira "[figura]"
const semImg = s => String(s ?? '').replace(/!\[[^\]]*\]\([^)]*\)/g, t('[figura]'));
const L = 'ABCDE';
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hoje = () => iso(new Date());
const somaDias = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const difDias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
const DSEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dCurta = s => { const d = new Date(s + 'T12:00:00'); return d.getDate() + ' ' + t(MES[d.getMonth()]); };
const dSem = s => t(DSEM[new Date(s + 'T12:00:00').getDay()]);
const mmss = ms => { const t = Math.max(0, Math.round(ms / 1000)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };

const ICON = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  q: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11"/><circle cx="5.2" cy="18" r="1.3"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
  cards: '<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 3h10a3 3 0 0 1 3 3v11"/>',
  book: '<path d="M4 19V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14"/>',
  spark: '<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>',
  chart: '<path d="M4 20V11M10 20V5M16 20v-6M2 20h20"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 14h.01M15 14h.01"/>',
  up: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  mark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  next: '<path d="M9 18l6-6-6-6"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  send: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  chk: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alerta: '<path d="M12 7.5v5.5M12 16.5v.01"/>'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

const NAV = [
  ['inicio', 'Início', 'home'], ['questoes', 'Questões', 'q'], ['simulados', 'Simulados', 'timer'],
  ['flashcards', 'Flashcards', 'cards'], ['resumos', 'Resumos', 'book'], ['pilulas', 'Pílulas', 'spark'],
  ['desempenho', 'Desempenho', 'chart'], ['cronograma', 'Cronograma', 'cal'], ['assistente', 'Cúspide IA', 'bot'],
  ['autoria', 'Minhas questões', 'pen'], ['assinatura', 'Assinatura', 'card'], ['conta', 'Minha conta', 'user'], ['admin', 'Administração', 'up']
];
const navItens = () => NAV.filter(n => (n[0] !== 'admin' || (aluno && aluno.admin)) && (n[0] !== 'autoria' || (aluno && aluno.professor)) && (n[0] !== 'assinatura' || ['teste', 'amostra', 'assinatura'].includes(acesso.motivo)));
const TABS = ['inicio', 'questoes', 'flashcards', 'resumos'];

/* ---------- API e sessão ---------- */
const TOKEN_KEY = 'esmalte:token';
let token = null, aluno = null, iaOn = false, acesso = { liberado: true, motivo: 'livre' };
try { token = localStorage.getItem(TOKEN_KEY); } catch (e) { token = null; }
class ErroApi extends Error { constructor(msg, status, dados) { super(msg); this.status = status; this.dados = dados; } }
async function api(caminho, { method = 'GET', body } = {}) {
  let r;
  try {
    r = await fetch('/api' + caminho, { method, cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-Idioma': idioma, ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (e) { throw new ErroApi(t('Sem conexão com o servidor.'), 0); }
  let dados = null; try { dados = await r.json(); } catch (e) { dados = null; }
  if (r.status === 401 && token) { sair({ titulo: t('Sessão expirada'), texto: t('Entre novamente para continuar.'), tipo: 'alerta' }); }
  if (!r.ok) throw new ErroApi(dados && dados.error ? t(dados.error) : t('Erro {n}', { n: r.status }), r.status, dados);
  return dados;
}
function sair(msg) {
  try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignora */ }
  token = null; aluno = null;
  location.hash = '';
  telaAuth('entrar', msg);
}
// Estado da tela de login (para redesenhar ao trocar de idioma) e seletor de idioma com bandeiras (símbolos SVG em index.html)
let authModo = 'entrar', authToken = '';
const seletorIdioma = (cls = '') => `<div class="langs ${cls}" role="group" aria-label="${esc(t('Idioma'))}">${IDIOMAS.map(([i, nome, f]) => `<button type="button" data-act="idioma" data-i="${i}" ${i === idioma ? 'aria-current="true"' : ''} title="${nome}" aria-label="${nome}"><svg aria-hidden="true"><use href="#flag-${f}"/></svg></button>`).join('')}</div>`;
// Textos fixos do index.html que dependem do idioma
function aplicaIdioma() { const s = $('.side'), tb = $('#tabs'); if (s) s.setAttribute('aria-label', t('Menu principal')); if (tb) tb.setAttribute('aria-label', t('Navegação')); }
aplicaIdioma();

/* ---------- estado e persistência ---------- */
const VAZIO = () => ({ v: 1, upd: 0, resp: {}, cad: { 'Revisar depois': [] }, srs: {}, meus: [], sims: [], plano: null, ativ: {}, lidos: [], vistos: [], meta: 20, imp: { questoes: [], decks: [], resumos: [] } });
let st = VAZIO();
const chaveLocal = () => 'esmalte:estado:' + (aluno ? aluno.id : '0');
let gravando = false, denovo = false, tSave = null, modo = 'carregando';
const SYNC = { conta: 'Progresso salvo na sua conta', salvando: 'Salvando…', carregando: 'Sincronizando…', offline: 'Sem conexão; salvando neste aparelho' };
function setSync(m) { modo = m; const a = $('#sync'), b = $('#sync2'); if (a) a.textContent = t(SYNC[m] || ''); if (b) b.textContent = m === 'conta' ? t('Salvo') : m === 'offline' ? t('Offline') : t('Salvando…'); }
function saveLocal() { try { localStorage.setItem(chaveLocal(), JSON.stringify(st)); } catch (e) { /* ignora */ } }
function save() { st.upd = Date.now(); saveLocal(); setSync('salvando'); clearTimeout(tSave); tSave = setTimeout(push, 1200); }
async function push() {
  if (!aluno) return;
  if (gravando) { denovo = true; return; }
  gravando = true;
  try {
    await api('/estado', { method: 'PUT', body: { estado: st } });
    setSync('conta');
  } catch (e) {
    if (e.status === 409 && e.dados && e.dados.estado) { st = Object.assign(VAZIO(), e.dados.estado); saveLocal(); render(); setSync('conta'); }
    else { setSync('offline'); clearTimeout(tSave); tSave = setTimeout(push, 15000); }
  }
  gravando = false;
  if (denovo) { denovo = false; push(); }
}
async function carregarEstado() {
  try { const raw = localStorage.getItem(chaveLocal()); if (raw) st = Object.assign(VAZIO(), JSON.parse(raw)); else st = VAZIO(); } catch (e) { st = VAZIO(); }
  try {
    const r = await api('/estado');
    if (r.estado && (r.versao || 0) > (st.upd || 0)) { st = Object.assign(VAZIO(), r.estado); saveLocal(); }
    else if ((st.upd || 0) > (r.versao || 0)) push();
    setSync('conta');
  } catch (e) { setSync('offline'); }
}
window.addEventListener('online', () => push());

/** Percentual real por alternativa (primeira tentativa de cada aluno), em cache por questão */
const stats = {};
function enviaResposta(q, sel, origem) {
  if (!C.questoes.some(x => x.id === q.id)) return; // questões pessoais (geradas pela IA) não entram na estatística
  api('/respostas', { method: 'POST', body: { questao_id: q.id, alternativa: sel, origem } })
    .then(r => { stats[q.id] = r; if (cur === 'questoes' && ui.q.ses && ui.q.ses.ids[ui.q.ses.i] === q.id) render(); })
    .catch(() => { /* a estatística é opcional */ });
}

/* ---------- conteúdo ---------- */
let DISC = [];
const disc = id => DISC.find(d => d.id === id) || { id, nome: id || t('Outros'), cor: '#5b6f70' };
const QS = () => C.questoes.concat(st.imp.questoes || []);
const qById = id => QS().find(q => q.id === id);
const DECKS = () => C.decks.concat(st.imp.decks || [], st.meus || []);
const RES = () => C.resumos.concat(st.imp.resumos || []);
const cardsOf = d => (d.cards || []).map((c, i) => ({ id: d.id + '#' + (c[2] || i), f: c[0], v: c[1], deck: d.id }));
const allCards = () => DECKS().flatMap(cardsOf);
const isDue = c => { const s = st.srs[c.id]; return s && s.due <= hoje(); };
const dueCards = () => allCards().filter(isDue);
function deckStats(d) { const cs = cardsOf(d); let due = 0, novos = 0, mad = 0; for (const c of cs) { const s = st.srs[c.id]; if (!s) novos++; else { if (s.due <= hoje()) due++; if (s.int >= 21) mad++; } } return { total: cs.length, due, novos, mad }; }

function marca(k, n = 1) { const d = hoje(); const a = st.ativ[d] || (st.ativ[d] = { q: 0, qo: 0, c: 0, co: 0 }); a[k] = (a[k] || 0) + n; }
function registra(q, sel, origem = 'banco') { enviaResposta(q, sel, origem); const ok = sel === q.correta; const r = st.resp[q.id] || { n: 0, a: 0 }; r.n++; if (ok) r.a++; r.s = sel; r.ok = ok; r.t = hoje(); st.resp[q.id] = r; marca('q'); if (ok) marca('qo'); }
function sequencia() { const tem = x => { const a = st.ativ[x]; return a && (a.q || a.c); }; let d = hoje(), n = 0; if (!tem(d)) d = somaDias(d, -1); while (tem(d)) { n++; d = somaDias(d, -1); } return n; }
function geral() { const rs = Object.values(st.resp); const n = rs.length, ok = rs.filter(r => r.ok).length; return { n, ok, acc: pct(ok, n) }; }
function porDisc() {
  const m = {};
  for (const q of QS()) { const r = st.resp[q.id]; if (!r) continue; const x = m[q.disc] || (m[q.disc] = { n: 0, ok: 0 }); x.n++; if (r.ok) x.ok++; }
  return Object.entries(m).map(([id, v]) => ({ id, ...v, acc: pct(v.ok, v.n) })).sort((a, b) => b.n - a.n);
}
const fracos = () => porDisc().filter(x => x.n >= 2).sort((a, b) => a.acc - b.acc || b.n - a.n).filter(x => x.acc < 80);
function retencao() { let c = 0, co = 0; for (let i = 0; i < 30; i++) { const a = st.ativ[somaDias(hoje(), -i)]; if (a) { c += a.c || 0; co += a.co || 0; } } return { c, ok: co, p: pct(co, c) }; }

function sm2(s, g) {
  s = s ? { ...s } : { ef: 2.5, rep: 0, int: 0 };
  if (g < 3) { s.rep = 0; s.int = 0; }
  else {
    if (s.rep === 0) s.int = { 3: 1, 4: 2, 5: 4 }[g];
    else if (s.rep === 1) s.int = { 3: 3, 4: 6, 5: 8 }[g];
    else s.int = Math.max(s.int + 1, Math.round(s.int * s.ef * (g === 3 ? 0.8 : g === 5 ? 1.3 : 1)));
    s.rep++;
  }
  s.ef = Math.max(1.3, s.ef + (0.1 - (5 - g) * (0.08 + (5 - g) * 0.02)));
  s.due = somaDias(hoje(), s.int);
  return s;
}
const rotInt = n => n <= 0 ? t('agora') : n === 1 ? t('1 dia') : n < 30 ? t('{n} dias', { n }) : n < 60 ? t('1 mês') : t('{n} meses', { n: Math.round(n / 30) });

let toastT = null;
function toast(msg) { let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); el.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:30;background:var(--pri2);color:#fff;padding:10px 16px;border-radius:12px;font-size:13px;max-width:90vw;box-shadow:0 10px 30px #0004'; document.body.appendChild(el); } el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3200); }

/* ---------- estado de tela ---------- */
const main = $('#main');
let cur = 'inicio';
const novoUi = () => ({
  q: { f: { disc: '', nivel: '', dif: '', status: '', busca: '' }, ses: null, menu: false, pagina: 1, por: 20 },
  sim: { cfg: { discs: [], n: 10, tempo: true }, run: null, res: null, conf: false },
  fc: { ses: null, disc: '', busca: '', edit: null, conf: false },
  res: { open: null, disc: '' },
  cr: { edit: false, sem: 0, conf: false, cfg: null },
  ia: { msgs: [], busy: false, ctx: null, discCtx: '' },
  imp: { msg: '', conf: '', resumo: null, carregando: false, importando: false, msgPerfil: '', msgSenha: '' },
  aut: { lista: null, carregando: false, filtro: '', edit: null, conf: false, salvando: false },
  rev: { lista: null, total: 0, pagina: 1, por: 20, carregando: false, abre: '', recusa: '', usu: null, busca: '', aba: 'geral', online: null },
  ass: { dados: null, carregando: false, conf: false, enviando: '' },
  alu: { dados: null, carregando: false, busca: '', sit: 'ativos', perfil: '', por: 20, pagina: 1, sel: '', edit: null, conf: '' }
});
let ui = novoUi();
const V = {};

function navRender() {
  const due = dueCards().length;
  $('#quem2').innerHTML = aluno ? `${ic('user')}<span>${esc(aluno.nome)}</span>` : '';
  $('#nav').innerHTML = navItens().map(([id, nome, i]) => `<a href="#${id}" ${cur === id ? 'aria-current="page"' : ''}>${ic(i)}<span>${t(nome)}</span>${id === 'flashcards' && due ? `<span class="badge">${due}</span>` : ''}</a>`).join('')
    + seletorIdioma('langs-nav') + `<div class="rodape">${aluno ? `<a class="quem" href="#conta" title="${t('Minha conta')}">${ic('user')}<span><b>${esc(aluno.nome)}</b><small>${esc(aluno.email)}</small></span></a>` : ''}`
    + `<button type="button" class="sair" data-act="sair" title="${t('Sair')}" aria-label="${t('Sair')}">${ic('out')}</button></div>`;
  const tabs = TABS.map(id => { const n = NAV.find(x => x[0] === id); return `<a href="#${id}" ${cur === id ? 'aria-current="page"' : ''}>${ic(n[2])}<span>${t(n[1])}</span>${id === 'flashcards' && due ? `<span class="badge">${due}</span>` : ''}</a>`; }).join('');
  const outro = !TABS.includes(cur);
  $('#tabs').innerHTML = tabs + `<button type="button" data-act="mais" ${outro ? 'aria-current="page"' : ''}>${ic('more')}<span>${t('Mais')}</span></button>`;
}
function render() { (V[cur] || V.inicio)(); navRender(); setSync(modo); }

/* ---------- início ---------- */
V.inicio = () => {
  const a = st.ativ[hoje()] || {}, qh = a.q || 0, meta = st.meta || 20, p = Math.min(1, qh / meta);
  const g = geral(), due = dueCards().length, seq = sequencia();
  const R = 52, CC = 2 * Math.PI * R, hh = new Date().getHours();
  const saud = hh < 12 ? t('Bom dia') : hh < 18 ? t('Boa tarde') : t('Boa noite');
  const novas = QS().filter(q => !st.resp[q.id]).length;
  const dia = st.plano ? st.plano.dias.find(d => d.d === hoje()) : null;
  const fr = fracos().slice(0, 3);
  const pis = C.pilulas.map((x, i) => ({ ...x, i }));
  main.innerHTML = avisoAcesso() + `
  <section class="today">
    <div class="ring" role="img" aria-label="${t('{qh} de {meta} questões hoje', { qh, meta })}">
      <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" fill="none" stroke="#ffffff22" stroke-width="12"/><circle cx="60" cy="60" r="${R}" fill="none" stroke="var(--acc)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${CC}" stroke-dashoffset="${CC * (1 - p)}"/></svg>
      <div class="v"><b>${qh}</b><span>${t('de {meta} hoje', { meta })}</span></div>
    </div>
    <div class="grid" style="gap:16px">
      <div><h1>${saud}, ${esc(String(aluno.nome).trim().split(/\s+/)[0])}.</h1><p style="color:var(--sobre3);margin-top:6px">${p >= 1 ? t('Meta de questões do dia batida.') : t('Faltam {n} questões para a meta de hoje.', { n: meta - qh })}</p></div>
      <div class="kpis">
        <div class="kpi"><b>${g.acc}%</b><span>${t('acerto em {n} questões', { n: g.n })}</span></div>
        <div class="kpi"><b>${due}</b><span>${t('cards para revisar')}</span></div>
        <div class="kpi"><b>${seq}</b><span>${seq === 1 ? t('dia seguido') : t('dias seguidos')}</span></div>
      </div>
      <label class="f" style="color:var(--sobre3);max-width:220px">${t('Meta diária de questões')}
        <select data-chg="meta">${[10, 20, 30, 50, 80].map(n => `<option ${n === meta ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    </div>
  </section>
  <section class="sec grid g2">
    <button type="button" class="card go" data-act="novas"><span class="ico">${ic('q')}</span><span><b>${t('Resolver questões novas')}</b><span class="small">${t('{n} ainda não respondidas', { n: novas })}</span></span></button>
    <button type="button" class="card go" data-act="revisar"><span class="ico">${ic('cards')}</span><span><b>${t('Revisar flashcards')}</b><span class="small">${due ? t('{n} para hoje', { n: due }) : t('Nada pendente; estude um baralho novo')}</span></span></button>
    <a class="card go" href="#simulados"><span class="ico">${ic('timer')}</span><span><b>${t('Fazer um simulado')}</b><span class="small">${t('Monte por disciplina, com cronômetro')}</span></span></a>
    <a class="card go" href="#resumos"><span class="ico">${ic('book')}</span><span><b>${t('Ler um resumo')}</b><span class="small">${t('{n} ainda não lidos', { n: RES().length - st.lidos.length })}</span></span></a>
  </section>
  <section class="sec"><div class="row" style="margin-bottom:12px"><h2>${t('Pílulas de revisão')}</h2><span class="sp"></span><a href="#pilulas" class="btn ghost sm">${t('Ver todas')}</a></div>
    <div class="mini-stories">${pis.map(x => `<a href="#pilulas" data-act="pil" data-i="${x.i}" class="${st.vistos.includes(x.i) ? 'seen' : ''}" style="background:linear-gradient(160deg,${disc(x.disc).cor},var(--pri2))"><small>${esc(disc(x.disc).nome)}</small>${esc(x.titulo)}</a>`).join('')}</div></section>
  <section class="sec grid g2">
    <div class="card"><div class="row" style="margin-bottom:12px"><h2>${t('Hoje no cronograma')}</h2><span class="sp"></span><a class="btn ghost sm" href="#cronograma">${t('Abrir')}</a></div>
      ${dia ? tarefasHTML(dia) : st.plano ? `<p class="mut">${t('Hoje é dia de descanso no seu plano.')}</p>` : `<p class="mut" style="margin-bottom:12px">${t('Gere um plano de estudos até a data da sua prova.')}</p><a class="btn pri" href="#cronograma">${t('Montar cronograma')}</a>`}
    </div>
    <div class="card"><h2 style="margin-bottom:12px">${t('Pontos a reforçar')}</h2>
      ${fr.length ? fr.map(x => `<div class="brow"><span class="tag"><i class="dot" style="background:${disc(x.id).cor}"></i>${esc(disc(x.id).nome)}</span><div class="bar"><i style="width:${x.acc}%;background:${x.acc < 50 ? 'var(--err)' : 'var(--acc)'}"></i></div><span class="n">${x.acc}%</span></div>`).join('') + `<button type="button" class="btn sm" style="margin-top:10px" data-act="treinar" data-d="${fr[0].id}">${t('Treinar {nome}', { nome: esc(disc(fr[0].id).nome) })}</button>` : `<p class="mut">${t('Responda algumas questões e os temas com menor acerto aparecem aqui.')}</p>`}
    </div>
  </section>
  <p class="note">${t('Conteúdo de amostra: {q} questões autorais, {c} flashcards e {r} resumos. Amplie o banco em Importar conteúdo.', { q: C.questoes.length, c: C.decks.reduce((s, d) => s + d.cards.length, 0), r: C.resumos.length })}</p>`;
};

/* ---------- questões ---------- */
function filtra(f) {
  const b = (f.busca || '').toLowerCase().trim();
  return QS().filter(q => {
    if (f.disc && q.disc !== f.disc) return false;
    if (f.nivel && q.nivel !== f.nivel) return false;
    if (f.dif && String(q.dif) !== f.dif) return false;
    if (f.origem && (q.origem || 'autoral') !== f.origem) return false;
    if (f.banca && (q.fonte || {}).banca !== f.banca) return false;
    if (f.ano && String((q.fonte || {}).ano) !== f.ano) return false;
    const r = st.resp[q.id];
    if (f.status === 'novas' && r) return false;
    if (f.status === 'respondidas' && !r) return false;
    if (f.status === 'erradas' && !(r && !r.ok)) return false;
    if (f.status === 'acertadas' && !(r && r.ok)) return false;
    if (f.status && f.status.startsWith('cad:') && !(st.cad[f.status.slice(4)] || []).includes(q.id)) return false;
    if (b && !(q.enunciado + ' ' + q.assunto + ' ' + disc(q.disc).nome + ' ' + fonteTxt(q)).toLowerCase().includes(b)) return false;
    return true;
  });
}
const ORIGENS_Q = { autoral: 'Questão ODONTOmemory', professor: 'Professor', concurso: 'Concurso', residencia: 'Residência', vestibular: 'Vestibular', enade: 'ENADE', teste_progresso: 'Teste de Progresso' };
/** "VUNESP · 2025 · Prefeitura de Itatiba-SP · Dentista" (ou "Adaptada de ...") */
const fonteTxt = q => { const f = q.fonte; if (!f) return ''; const s = [f.banca, f.ano, f.instituicao, f.cargo].filter(Boolean).join(' · '); return s && (f.adaptada ? t('Adaptada de {fonte}', { fonte: s }) : s); };
const opcoes = (lista, sel) => [...new Set(lista.filter(Boolean).map(String))].sort().map(v => `<option ${sel === v ? 'selected' : ''}>${esc(v)}</option>`).join('');
const stTag = q => { const r = st.resp[q.id]; return !r ? `<span class="st new">${t('Nova')}</span>` : r.ok ? `<span class="st ok">${t('Acertou')}</span>` : `<span class="st err">${t('Errou')}</span>`; };
const DIFS = { 1: 'Fácil', 2: 'Média', 3: 'Difícil' };
function listaQ() {
  const l = filtra(ui.q.f), Q = ui.q, pags = Math.max(1, Math.ceil(l.length / Q.por));
  Q.pagina = Math.min(Math.max(1, Q.pagina), pags);
  $('#qcount').textContent = (l.length === 1 ? t('1 questão') : t('{n} questões', { n: l.length }));
  $('#qgo').disabled = $('#qrand').disabled = !l.length;
  // Só a página atual vai para a tela; "Resolver" continua valendo para todas as filtradas
  $('#qpag').innerHTML = l.length > 20 ? `<span class="small">${t('Página {p} de {n}', { p: Q.pagina, n: pags })}</span><span class="sp"></span>
    <select data-chg="qpor" aria-label="${t('Por página')}" style="width:auto">${[20, 50, 100].map(n => `<option value="${n}" ${n === Q.por ? 'selected' : ''}>${t('{n} por página', { n })}</option>`).join('')}</select>
    <button type="button" class="btn sm" data-act="qpag" data-d="-1" ${Q.pagina <= 1 ? 'disabled' : ''}>${ic('back')}${t('Anterior')}</button><button type="button" class="btn sm" data-act="qpag" data-d="1" ${Q.pagina >= pags ? 'disabled' : ''}>${t('Próxima')}${ic('next')}</button>` : '';
  $('#qres').innerHTML = l.length ? l.slice((Q.pagina - 1) * Q.por, Q.pagina * Q.por).map(q => `<button type="button" class="qrow" data-act="abrirq" data-id="${esc(q.id)}"><i class="dot" style="background:${disc(q.disc).cor}"></i><span><span class="t">${esc(semImg(q.enunciado))}</span><span class="small">${esc(disc(q.disc).nome)} · ${esc(q.assunto)} · ${esc(t(q.nivel))}${q.fonte && q.fonte.banca ? ` · ${esc(q.fonte.banca)}${q.fonte.ano ? ' ' + q.fonte.ano : ''}` : ''}</span></span>${stTag(q)}</button>`).join('') : `<div class="empty">${t('Nenhuma questão com esses filtros.')}</div>`;
}
V.questoes = () => {
  if (ui.q.ses) return ui.q.ses.fim ? fimSessao() : solver();
  const f = ui.q.f, niveis = [...new Set(QS().map(q => q.nivel))];
  const origens = [...new Set(QS().map(q => q.origem || 'autoral'))], fontes = QS().map(q => q.fonte || {});
  const bancas = opcoes(fontes.map(x => x.banca), f.banca), anos = opcoes(fontes.map(x => x.ano), f.ano);
  const cads = Object.keys(st.cad);
  main.innerHTML = `
  <div class="head"><div><h1>${t('Banco de questões')}</h1><p>${t('Questões comentadas alternativa por alternativa. Filtre, resolva e salve em cadernos.')}</p></div></div>
  <div class="filters">
    <label class="f">${t('Disciplina')}<select data-f="disc"><option value="">${t('Todas')}</option>${DISC.map(d => `<option value="${d.id}" ${f.disc === d.id ? 'selected' : ''}>${esc(d.nome)}</option>`).join('')}</select></label>
    <label class="f">${t('Nível')}<select data-f="nivel"><option value="">${t('Todos')}</option>${niveis.map(n => `<option value="${esc(n)}" ${f.nivel === n ? 'selected' : ''}>${esc(t(n))}</option>`).join('')}</select></label>
    ${origens.length > 1 ? `<label class="f">${t('Origem')}<select data-f="origem"><option value="">${t('Todas')}</option>${origens.map(o => `<option value="${o}" ${f.origem === o ? 'selected' : ''}>${esc(t(ORIGENS_Q[o] || o))}</option>`).join('')}</select></label>` : ''}
    ${bancas ? `<label class="f">${t('Banca')}<select data-f="banca"><option value="">${t('Todas')}</option>${bancas}</select></label>` : ''}
    ${anos ? `<label class="f">${t('Ano')}<select data-f="ano"><option value="">${t('Todos')}</option>${anos}</select></label>` : ''}
    <label class="f">${t('Dificuldade')}<select data-f="dif"><option value="">${t('Todas')}</option>${[1, 2, 3].map(n => `<option value="${n}" ${f.dif === String(n) ? 'selected' : ''}>${t(DIFS[n])}</option>`).join('')}</select></label>
    <label class="f">${t('Status')}<select data-f="status"><option value="">${t('Todas')}</option><option value="novas" ${f.status === 'novas' ? 'selected' : ''}>${t('Não respondidas')}</option><option value="respondidas" ${f.status === 'respondidas' ? 'selected' : ''}>${t('Respondidas')}</option><option value="erradas" ${f.status === 'erradas' ? 'selected' : ''}>${t('Errei')}</option><option value="acertadas" ${f.status === 'acertadas' ? 'selected' : ''}>${t('Acertei')}</option>${cads.map(c => `<option value="cad:${esc(c)}" ${f.status === 'cad:' + c ? 'selected' : ''}>${t('Caderno: {nome}', { nome: esc(t(c)) })}</option>`).join('')}</select></label>
    <label class="f">${t('Buscar')}<input type="search" data-f="busca" value="${esc(f.busca)}" placeholder="${t('Palavra no enunciado')}"></label>
  </div>
  <div class="row" style="margin-bottom:14px"><b id="qcount"></b><span class="sp"></span><button type="button" class="btn" id="qrand" data-act="qrand">${t('Ordem aleatória')}</button><button type="button" class="btn pri" id="qgo" data-act="qgo">${t('Resolver em sequência')}</button></div>
  <div class="qlist" id="qres"></div>
  <div class="row" id="qpag" style="margin-top:12px"></div>
  <section class="sec"><h2>${t('Cadernos')}</h2><p class="mut" style="margin:6px 0 12px">${t('Listas suas de questões para revisar depois. Adicione pelo marcador dentro da questão.')}</p>
    <div class="row">${cads.map(c => `<button type="button" class="chip" data-act="vercad" data-n="${esc(c)}">${ic('mark')}${esc(t(c))} <b>${(st.cad[c] || []).length}</b></button>`).join('')}</div>
    <form class="row" style="margin-top:12px;max-width:460px" data-form="novocad"><input type="text" name="n" placeholder="${t('Nome do novo caderno')}" maxlength="40" required style="flex:1"><button class="btn">${t('Criar')}</button></form>
  </section>`;
  listaQ();
};
function iniciaQ(ids, i = 0) { ui.q.ses = { ids, i, ans: {} }; ui.q.menu = false; if (cur !== 'questoes') location.hash = 'questoes'; else { render(); main.focus(); scrollTo(0, 0); } }
function solver() {
  const s = ui.q.ses, q = qById(s.ids[s.i]);
  if (!q) { ui.q.ses = null; return V.questoes(); }
  const d = disc(q.disc), ans = s.ans[q.id], done = ans !== undefined, est = done ? stats[q.id] : null, dist = est && est.total ? est.por.map(n => pct(n, est.total)) : null;
  const naCad = Object.keys(st.cad).filter(c => st.cad[c].includes(q.id));
  main.innerHTML = `<div class="solver">
  <div class="qhead">
    <button type="button" class="btn ghost sm" data-act="sairq">${ic('back')}<span>${t('Banco')}</span></button>
    <span class="qnum">${t('Questão {n}/{total}', { n: String(s.i + 1).padStart(2, '0'), total: String(s.ids.length).padStart(2, '0') })}</span>
    <span class="sp"></span>
    <div class="pop"><button type="button" class="btn sm" data-act="qmenu" aria-expanded="${ui.q.menu}">${ic('mark')}<span>${naCad.length ? t('Salva') : t('Salvar')}</span></button>
      ${ui.q.menu ? `<div class="menu">${Object.keys(st.cad).map(c => `<label><input type="checkbox" data-chg="cad" data-n="${esc(c)}" ${naCad.includes(c) ? 'checked' : ''}>${esc(t(c))}</label>`).join('')}</div>` : ''}</div>
  </div>
  <div class="row"><span class="tag"><i class="dot" style="background:${d.cor}"></i>${esc(d.nome)}</span><span class="tag">· ${esc(q.assunto)}</span><span class="tag">· ${esc(t(q.nivel))}</span><span class="tag">· ${t(DIFS[q.dif] || '')}</span>${done ? (ans === q.correta ? `<span class="st ok">${t('Correto')}</span>` : `<span class="st err">${t('Errado')}</span>`) : ''}</div>
  <p class="enun">${fmt(q.enunciado)}</p>
  ${q.autor ? `<p class="small autor">${ic('pen')}${t('Questão elaborada por {autor}', { autor: esc(q.autor) })}</p>` : fonteTxt(q) ? `<p class="small autor">${ic('book')}${esc(fonteTxt(q))}</p>` : ''}
  <div class="alts">${q.alts.map((al, i) => {
    const cls = done ? (i === q.correta ? 'ok' : i === ans ? 'err' : '') : '';
    return `<button type="button" class="alt ${cls}" data-act="resp" data-i="${i}" ${done ? 'disabled' : ''}><span class="l">${L[i]}</span><span>${fmt(al)}${done ? `${dist ? `<span class="pc"><span class="bar"><i style="width:${dist[i]}%"></i></span>${dist[i]}%</span>` : ''}${q.coment && q.coment[i] ? `<span class="cm" style="display:block">${fmt(q.coment[i])}</span>` : ''}` : ''}</span></button>`;
  }).join('')}</div>
  ${done ? `<p class="verdict ${ans === q.correta ? 'ok' : 'err'}">${ans === q.correta ? t('Você acertou.') : t('Você marcou {m}. A correta é a {c}.', { m: L[ans], c: L[q.correta] })}</p>
    ${q.explicacao ? `<div class="expl"><b>${t('Comentário')}</b><p style="margin-top:4px">${fmt(q.explicacao)}</p></div>` : ''}
    <p class="small" style="margin-top:8px">${est ? t(est.total === 1 ? 'Percentuais da primeira tentativa de {n} aluno.' : 'Percentuais da primeira tentativa de {n} alunos.', { n: est.total }) : C.questoes.some(x => x.id === q.id) ? t('Carregando a estatística dos alunos…') : ''}</p>
    ${iaOn ? `<div class="ia"><button type="button" class="btn sm" data-act="iaq" data-m="passo">${ic('bot')}${t('Explicar passo a passo')}</button><button type="button" class="btn sm" data-act="iaq" data-m="alts">${t('Por que as outras estão erradas?')}</button><button type="button" class="btn sm" data-act="iaq" data-m="similar">${t('Criar questão parecida')}</button></div>` : ''}` : `<p class="kbd" style="margin-top:14px">${t('Atalhos: <kbd>A</kbd>–<kbd>E</kbd> responde, <kbd>→</kbd> próxima, <kbd>←</kbd> anterior.')}</p>`}
  <div class="qfoot"><button type="button" class="btn" data-act="ant" ${s.i === 0 ? 'disabled' : ''}>${ic('back')}${t('Anterior')}</button><span class="sp"></span>
    ${s.i < s.ids.length - 1 ? `<button type="button" class="btn pri" data-act="prox">${done ? t('Próxima') : t('Pular')}${ic('next')}</button>` : `<button type="button" class="btn pri" data-act="fimq">${t('Concluir')}</button>`}</div>
  </div>`;
}
function fimSessao() {
  const s = ui.q.ses, feitas = s.ids.filter(id => s.ans[id] !== undefined), certas = feitas.filter(id => s.ans[id] === qById(id).correta);
  const erradas = feitas.filter(id => !certas.includes(id));
  main.innerHTML = `<div class="head"><div><h1>${t('Sessão concluída')}</h1><p>${t('{n} de {total} questões respondidas.', { n: feitas.length, total: s.ids.length })}</p></div></div>
  <div class="kpis"><div class="kpi"><b>${pct(certas.length, feitas.length)}%</b><span>${t('de acerto')}</span></div><div class="kpi"><b>${certas.length}</b><span>${t('acertos')}</span></div><div class="kpi"><b>${erradas.length}</b><span>${t('erros')}</span></div></div>
  <div class="row" style="margin-top:20px">${erradas.length ? `<button type="button" class="btn acc" data-act="refazer">${t('Refazer as {n} erradas', { n: erradas.length })}</button>` : ''}<button type="button" class="btn" data-act="sairq">${t('Voltar ao banco')}</button><a class="btn ghost" href="#desempenho">${t('Ver desempenho')}</a></div>`;
  ui.q.ses.err = erradas;
}
function responder(i) { const s = ui.q.ses, q = qById(s.ids[s.i]); if (!q || s.ans[q.id] !== undefined || i >= q.alts.length) return; if (limiteAmostra()) return; s.ans[q.id] = i; registra(q, i); save(); render(); }

/* ---------- simulados ---------- */
let tick = null;
V.simulados = () => {
  const S = ui.sim;
  if (S.run) return simRun();
  if (S.res) return simRes();
  const disp = QS().filter(q => !S.cfg.discs.length || S.cfg.discs.includes(q.disc)).length;
  main.innerHTML = `<div class="head"><div><h1>${t('Simulados')}</h1><p>${t('Monte uma prova com as disciplinas que quiser. O gabarito só aparece no final.')}</p></div></div>
  <div class="card"><h3>${t('Disciplinas')}</h3><p class="small" style="margin:4px 0 10px">${t('Nenhuma marcada = todas.')}</p>
    <div class="row">${DISC.map(d => `<button type="button" class="chip" data-act="simd" data-d="${d.id}" aria-pressed="${S.cfg.discs.includes(d.id)}"><i class="dot" style="background:${d.cor}"></i>${esc(d.nome)}</button>`).join('')}</div>
    <h3 style="margin-top:18px">${t('Número de questões')}</h3>
    <div class="row" style="margin-top:8px">${[5, 10, 20, 30].map(n => `<button type="button" class="chip" data-act="simn" data-n="${n}" aria-pressed="${S.cfg.n === n}" ${n > disp ? 'disabled' : ''}>${n}</button>`).join('')}<span class="small">${t('{n} disponíveis', { n: disp })}</span></div>
    <label class="row" style="margin-top:16px"><input type="checkbox" data-chg="simtempo" ${S.cfg.tempo ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--pri)">${t('Cronometrar (2 minutos por questão)')}</label>
    <button type="button" class="btn pri" style="margin-top:18px" data-act="simgo" ${disp ? '' : 'disabled'}>${t('Iniciar simulado com {n} questões', { n: Math.min(S.cfg.n, disp) })}</button>
  </div>
  <section class="sec"><h2>${t('Histórico')}</h2>${st.sims.length ? `<table class="stack"><thead><tr><th>${t('Data')}</th><th>${t('Questões')}</th><th>${t('Acerto')}</th><th>${t('Tempo')}</th></tr></thead><tbody>${st.sims.slice().reverse().slice(0, 15).map(x => `<tr><td>${dCurta(x.d)}</td><td class="num">${x.n}</td><td class="num">${pct(x.a, x.n)}%</td><td class="num">${mmss(x.dur)}</td></tr>`).join('')}</tbody></table>` : `<div class="empty">${t('Seus simulados aparecem aqui.')}</div>`}</section>`;
};
function simRun() {
  const R = ui.sim.run, q = qById(R.ids[R.i]), em = R.ids.filter(id => R.ans[id] === undefined).length;
  main.innerHTML = `<div class="sim-top"><span class="qnum">${t('Questão {n}/{total}', { n: R.i + 1, total: R.ids.length })}</span>${R.fim ? `<span class="timer" id="tmr">${mmss(R.fim - Date.now())}</span>` : ''}<button type="button" class="btn" data-act="simfim">${t('Finalizar')}</button></div>
  ${ui.sim.conf ? `<div class="confirm"><span>${em ? t('Há {n} questão(ões) em branco. Finalizar mesmo assim?', { n: em }) : t('Finalizar e ver o resultado?')}</span><span class="sp"></span><button type="button" class="btn pri sm" data-act="simok">${t('Finalizar')}</button><button type="button" class="btn sm" data-act="simvolta">${t('Continuar')}</button></div>` : ''}
  <div class="qgrid">${R.ids.map((id, i) => `<button type="button" data-act="simir" data-i="${i}" class="${R.ans[id] !== undefined ? 'a' : ''} ${i === R.i ? 'cur' : ''}" aria-label="${t('Questão {n}', { n: i + 1 })}">${i + 1}</button>`).join('')}</div>
  <div class="solver"><div class="row"><span class="tag"><i class="dot" style="background:${disc(q.disc).cor}"></i>${esc(disc(q.disc).nome)}</span><span class="tag">· ${esc(q.assunto)}</span></div>
  <p class="enun">${fmt(q.enunciado)}</p>
  <div class="alts">${q.alts.map((al, i) => `<button type="button" class="alt ${R.ans[q.id] === i ? 'sel' : ''}" data-act="simresp" data-i="${i}"><span class="l">${L[i]}</span><span>${fmt(al)}</span></button>`).join('')}</div>
  <div class="qfoot"><button type="button" class="btn" data-act="simant" ${R.i === 0 ? 'disabled' : ''}>${ic('back')}${t('Anterior')}</button><span class="sp"></span>${R.i < R.ids.length - 1 ? `<button type="button" class="btn pri" data-act="simprox">${t('Próxima')}${ic('next')}</button>` : `<button type="button" class="btn pri" data-act="simfim">${t('Finalizar')}</button>`}</div></div>`;
}
function simFinaliza() {
  const R = ui.sim.run; if (!R) return;
  let a = 0; const por = {};
  for (const id of R.ids) { const q = qById(id), x = por[q.disc] || (por[q.disc] = [0, 0]); x[1]++; const s = R.ans[id]; if (s !== undefined) { registra(q, s, 'simulado'); if (s === q.correta) { a++; x[0]++; } } }
  const dur = Date.now() - R.ini;
  st.sims.push({ d: hoje(), n: R.ids.length, a, dur, por });
  if (st.sims.length > 60) st.sims = st.sims.slice(-60);
  ui.sim.res = { ids: R.ids, ans: R.ans, a, dur, por }; ui.sim.run = null; ui.sim.conf = false;
  save(); if (cur === 'simulados') { render(); scrollTo(0, 0); }
}
function simRes() {
  const r = ui.sim.res, n = r.ids.length;
  main.innerHTML = `<div class="head"><div><h1>${t('Resultado do simulado')}</h1><p>${t('{a} de {n} corretas em {tempo}.', { a: r.a, n, tempo: mmss(r.dur) })}</p></div><div class="score">${pct(r.a, n)}%</div></div>
  <div class="card"><h2 style="margin-bottom:10px">${t('Por disciplina')}</h2>${Object.entries(r.por).map(([d, [a, t]]) => `<div class="brow"><span class="tag"><i class="dot" style="background:${disc(d).cor}"></i>${esc(disc(d).nome)}</span><div class="bar"><i style="width:${pct(a, t)}%"></i></div><span class="n">${a}/${t}</span></div>`).join('')}</div>
  <section class="sec"><h2>${t('Gabarito comentado')}</h2><div class="grid" style="gap:8px">${r.ids.map((id, i) => { const q = qById(id), s = r.ans[id], ok = s === q.correta; return `<details class="rev"><summary><b>${i + 1}.</b> <span class="st ${s === undefined ? 'new' : ok ? 'ok' : 'err'}">${s === undefined ? t('Em branco') : ok ? t('Acertou') : t('Errou')}</span><span class="small">${esc(disc(q.disc).nome)} · ${esc(q.assunto)}</span></summary><p class="enun" style="font-size:14.5px">${fmt(q.enunciado)}</p><p>${t('Sua resposta: <b>{r}</b> · Gabarito: <b>{g}</b> ({txt})', { r: s === undefined ? '—' : L[s], g: L[q.correta], txt: fmt(q.alts[q.correta]) })}</p>${q.explicacao ? `<div class="expl">${fmt(q.explicacao)}</div>` : ''}</details>`; }).join('')}</div></section>
  <div class="row" style="margin-top:20px"><button type="button" class="btn pri" data-act="simnovo">${t('Novo simulado')}</button>${r.ids.some(id => r.ans[id] !== qById(id).correta) ? `<button type="button" class="btn" data-act="simerr">${t('Treinar as que errei')}</button>` : ''}</div>`;
}

/* ---------- flashcards ---------- */
V.flashcards = () => {
  const F = ui.fc;
  if (F.ses) return revisao();
  if (F.edit) return editor();
  const due = dueCards().length, all = allCards(), novos = all.filter(c => !st.srs[c.id]).length, mad = all.filter(c => st.srs[c.id] && st.srs[c.id].int >= 21).length, ret = retencao();
  const b = F.busca.toLowerCase().trim();
  const decks = DECKS().filter(d => (!F.disc || d.disc === F.disc) && (!b || d.nome.toLowerCase().includes(b)));
  main.innerHTML = `<div class="head"><div><h1>${t('Flashcards')}</h1><p>${t('Repetição espaçada (SM-2): cada card volta no dia certo para você não esquecer.')}</p></div><div class="row"><button type="button" class="btn" data-act="novodeck">${t('Criar baralho')}</button><button type="button" class="btn pri" data-act="revisar" ${due ? '' : 'disabled'}>${t('Revisar hoje ({n})', { n: due })}</button></div></div>
  <div class="kpis"><div class="kpi"><b>${due}</b><span>${t('para revisar hoje')}</span></div><div class="kpi"><b>${novos}</b><span>${t('cards novos')}</span></div><div class="kpi"><b>${mad}</b><span>${t('aprendidos (21+ dias)')}</span></div><div class="kpi"><b>${ret.c ? ret.p + '%' : '—'}</b><span>${t('retenção em 30 dias')}</span></div></div>
  <div class="filters" style="margin-top:20px"><label class="f">${t('Disciplina')}<select data-chg="fcdisc"><option value="">${t('Todas')}</option>${DISC.map(d => `<option value="${d.id}" ${F.disc === d.id ? 'selected' : ''}>${esc(d.nome)}</option>`).join('')}</select></label><label class="f">${t('Buscar baralho')}<input type="search" data-chg="fcbusca" value="${esc(F.busca)}"></label></div>
  <div class="grid g3">${decks.map(d => { const s = deckStats(d), meu = (st.meus || []).some(m => m.id === d.id); return `<div class="card deck"><span class="tag"><i class="dot" style="background:${disc(d.disc).cor}"></i>${esc(disc(d.disc).nome)}${meu ? ' · ' + t('meu') : ''}</span><h3>${esc(d.nome)}</h3><div class="nums"><span class="due">${t('<b>{n}</b> revisar', { n: s.due })}</span><span>${t('<b>{n}</b> novos', { n: s.novos })}</span><span>${t('<b>{n}</b> total', { n: s.total })}</span></div><div class="bar" title="${t('aprendidos')}"><i style="width:${pct(s.mad, s.total)}%"></i></div><div class="row"><button type="button" class="btn pri sm" data-act="estudar" data-id="${esc(d.id)}" ${s.total ? '' : 'disabled'}>${t('Estudar')}</button><button type="button" class="btn sm" data-act="rapida" data-id="${esc(d.id)}" ${s.total ? '' : 'disabled'}>${t('Revisão rápida')}</button>${meu ? `<button type="button" class="btn ghost sm" data-act="editdeck" data-id="${esc(d.id)}">${t('Editar')}</button>` : ''}</div></div>`; }).join('') || `<div class="empty">${t('Nenhum baralho encontrado.')}</div>`}</div>`;
};
function iniciaFc(cards, modoR) {
  if (!cards.length) { toast(t('Nada para estudar agora neste baralho.')); return; }
  ui.fc.ses = { fila: cards, modo: modoR, vista: false, total: cards.length, ok: 0 };
  if (cur !== 'flashcards') location.hash = 'flashcards'; else { render(); scrollTo(0, 0); }
}
function revisao() {
  const S = ui.fc.ses;
  if (!S.fila.length) {
    main.innerHTML = `<div class="flash"><div class="fcard"><p class="front">${t('Sessão concluída')}</p><p class="mut">${t('{n} cards revisados.', { n: S.total })} ${S.modo === 'srs' ? t('Os próximos já estão agendados.') : ''}</p></div><div class="row" style="justify-content:center;margin-top:18px"><button type="button" class="btn pri" data-act="fcsair">${t('Voltar aos baralhos')}</button></div></div>`;
    return;
  }
  const c = S.fila[0], dk = DECKS().find(d => d.id === c.deck) || {}, feitos = S.total - S.fila.length;
  const prev = g => rotInt(sm2(st.srs[c.id], g).int);
  main.innerHTML = `<div class="flash"><div class="row" style="margin-bottom:10px"><button type="button" class="btn ghost sm" data-act="fcsair">${ic('back')}${t('Sair')}</button><span class="sp"></span><span class="small">${S.modo === 'srs' ? t('Repetição espaçada') : t('Revisão rápida')} · ${t('{n} restantes', { n: S.fila.length })}</span></div>
  <div class="bar" style="margin-bottom:16px"><i style="width:${pct(feitos, S.total)}%"></i></div>
  <div class="fcard"><span class="tag" style="justify-content:center"><i class="dot" style="background:${disc(dk.disc).cor}"></i>${esc(dk.nome || '')}</span><p class="front">${fmt(c.f)}</p>${S.vista ? `<p class="back">${fmt(c.v)}</p>` : ''}</div>
  ${!S.vista ? `<button type="button" class="btn pri" style="width:100%;margin-top:16px;min-height:54px" data-act="mostrar">${t('Mostrar resposta')} <span class="kbd" style="color:inherit;opacity:.8">${t('(espaço)')}</span></button>`
    : S.modo === 'srs' ? `<div class="grades"><button type="button" class="g1" data-act="nota" data-g="1">${t('Errei')}<small>${prev(1)}</small></button><button type="button" data-act="nota" data-g="3">${t('Difícil')}<small>${prev(3)}</small></button><button type="button" data-act="nota" data-g="4">${t('Bom')}<small>${prev(4)}</small></button><button type="button" class="g4" data-act="nota" data-g="5">${t('Fácil')}<small>${prev(5)}</small></button></div><p class="kbd" style="text-align:center;margin-top:8px">${t('Teclas <kbd>1</kbd> a <kbd>4</kbd>')}</p>`
    : `<div class="grades two"><button type="button" class="g1" data-act="nota" data-g="1">${t('Errei')}</button><button type="button" class="g4" data-act="nota" data-g="5">${t('Acertei')}</button></div>`}
  </div>`;
}
function nota(g) {
  const S = ui.fc.ses; if (!S || !S.vista) return;
  const c = S.fila.shift();
  if (S.modo === 'srs') st.srs[c.id] = sm2(st.srs[c.id], g);
  marca('c'); if (g >= 3) marca('co');
  if (g < 3) S.fila.push(c);
  S.vista = false; save(); render();
}
function editor() {
  const F = ui.fc;
  if (F.edit === 'novo') {
    main.innerHTML = `<div class="head"><div><h1>${t('Novo baralho')}</h1></div></div><form class="card editor" data-form="novodeck"><label class="f">${t('Nome')}<input type="text" name="nome" required maxlength="60"></label><label class="f">${t('Disciplina')}<select name="disc">${DISC.map(d => `<option value="${d.id}">${esc(d.nome)}</option>`).join('')}</select></label><div class="row"><button class="btn pri">${t('Criar e adicionar cards')}</button><button type="button" class="btn ghost" data-act="fcsair">${t('Cancelar')}</button></div></form>`;
    return;
  }
  const d = (st.meus || []).find(m => m.id === F.edit);
  if (!d) { F.edit = null; return V.flashcards(); }
  main.innerHTML = `<div class="head"><div><span class="tag"><i class="dot" style="background:${disc(d.disc).cor}"></i>${esc(disc(d.disc).nome)}</span><h1 style="margin-top:6px">${esc(d.nome)}</h1></div><button type="button" class="btn" data-act="fcsair">${t('Concluir')}</button></div>
  <form class="card editor" data-form="novocard"><label class="f">${t('Frente (pergunta)')}<textarea name="f" required maxlength="400"></textarea></label><label class="f">${t('Verso (resposta)')}<textarea name="v" required maxlength="600"></textarea></label><div class="row"><button class="btn pri">${t('Adicionar card')}</button><span class="small">${t('Use **texto** para negrito.')}</span></div></form>
  <section class="sec"><h2>${t('{n} cards', { n: d.cards.length })}</h2><div class="cards-list">${d.cards.map(c => `<div><span>${fmt(c[0])}</span><span class="mut">${fmt(c[1])}</span><button type="button" class="btn ghost sm" data-act="delcard" data-id="${esc(c[2])}" aria-label="${t('Excluir card')}">${t('Excluir')}</button></div>`).join('') || `<p class="mut">${t('Nenhum card ainda.')}</p>`}</div>
  <div style="margin-top:22px">${F.conf ? `<div class="confirm"><span>${t('Excluir o baralho e seus {n} cards?', { n: d.cards.length })}</span><button type="button" class="btn sm" style="color:var(--err)" data-act="deldeckok">${t('Excluir')}</button><button type="button" class="btn sm" data-act="deldeckno">${t('Cancelar')}</button></div>` : `<button type="button" class="btn ghost sm" style="color:var(--err)" data-act="deldeck">${t('Excluir baralho')}</button>`}</div></section>`;
}

/* ---------- resumos ---------- */
V.resumos = () => {
  const R = ui.res;
  if (R.open) return artigo();
  const l = RES().filter(r => !R.disc || r.disc === R.disc);
  main.innerHTML = `<div class="head"><div><h1>${t('Resumos')}</h1><p>${t('Os temas que mais caem, em leitura curta, com macetes e questões para fixar.')}</p></div><label class="f" style="min-width:220px">${t('Disciplina')}<select data-chg="resdisc"><option value="">${t('Todas')}</option>${DISC.map(d => `<option value="${d.id}" ${R.disc === d.id ? 'selected' : ''}>${esc(d.nome)}</option>`).join('')}</select></label></div>
  <div class="grid g3">${l.map(r => `<button type="button" class="card rcard" data-act="abrires" data-id="${esc(r.id)}"><span class="tag"><i class="dot" style="background:${disc(r.disc).cor}"></i>${esc(disc(r.disc).nome)}</span><h3>${esc(r.titulo)}</h3><p class="small">${esc(r.intro || '').slice(0, 120)}${(r.intro || '').length > 120 ? '…' : ''}</p><span class="small">${t('{n} min de leitura', { n: r.min || 5 })}${st.lidos.includes(r.id) ? ' · <b style="color:var(--ok)">' + t('Lido') + '</b>' : ''}</span></button>`).join('') || `<div class="empty">${t('Nenhum resumo nesta disciplina ainda.')}</div>`}</div>`;
};
function artigo() {
  const r = RES().find(x => x.id === ui.res.open); if (!r) { ui.res.open = null; return V.resumos(); }
  const lido = st.lidos.includes(r.id), qs = (r.questoes || []).filter(qById);
  main.innerHTML = `<article class="article"><div class="row"><button type="button" class="btn ghost sm" data-act="fechares">${ic('back')}${t('Resumos')}</button>
  <span class="tag"><i class="dot" style="background:${disc(r.disc).cor}"></i>${esc(disc(r.disc).nome)} · ${t('{n} min', { n: r.min || 5 })}</span></div>
  <h1 style="margin-top:6px">${esc(r.titulo)}</h1>${r.intro ? `<p class="lead">${fmt(r.intro)}</p>` : ''}
  ${(r.secoes || []).map(s => `<h2>${esc(s.t)}</h2>${s.p ? `<p>${fmt(s.p)}</p>` : ''}${s.lista ? `<ul>${s.lista.map(x => `<li>${fmt(x)}</li>`).join('')}</ul>` : ''}${s.tabela ? `<div class="scroll"><table class="stack"><thead><tr>${s.tabela.cab.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.tabela.linhas.map(l => `<tr>${l.map(c => `<td>${fmt(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`).join('')}
  ${r.macetes && r.macetes.length ? `<div class="mac"><h3>${t('Macetes')}</h3><ul>${r.macetes.map(m => `<li>${fmt(m)}</li>`).join('')}</ul></div>` : ''}
  <div class="card" style="margin-top:22px"><h3>${t('Fixe o conteúdo')}</h3><div class="row" style="margin-top:10px">${qs.length ? `<button type="button" class="btn pri" data-act="resq">${t('Resolver {n} questões do tema', { n: qs.length })}</button>` : ''}<button type="button" class="btn" data-act="lido">${lido ? t('Marcar como não lido') : t('Marcar como lido')}</button>${iaOn ? `<button type="button" class="btn ghost" data-act="iares">${ic('bot')}${t('Tirar dúvida com a Cúspide')}</button>` : ''}</div></div>
  </article>`;
}

/* ---------- pílulas ---------- */
let pilObs = null, pilIni = 0;
V.pilulas = () => {
  const P = C.pilulas;
  main.innerHTML = `<div class="head"><div><h1>${t('Pílulas')}</h1><p>${t('Macetes de um minuto para revisar no intervalo. Arraste para o lado.')}</p></div><div class="row"><button type="button" class="btn sm" data-act="pilant" aria-label="${t('Anterior')}">${ic('back')}</button><button type="button" class="btn sm" data-act="pilprox" aria-label="${t('Próxima')}">${ic('next')}</button></div></div>
  <div class="sdots" id="sdots">${P.map((_, i) => `<i data-i="${i}"></i>`).join('')}</div>
  <div class="stories" id="stories" tabindex="0" aria-label="${t('Pílulas')}">${P.map((p, i) => `<section class="story" data-i="${i}" style="background:linear-gradient(165deg,${disc(p.disc).cor},var(--pri2) 85%)"><span class="d">${esc(disc(p.disc).nome)} · ${i + 1}/${P.length}</span><h2>${esc(p.titulo)}</h2><p>${fmt(p.texto)}</p><button type="button" class="btn" data-act="treinar" data-d="${p.disc}">${t('Treinar questões')}</button></section>`).join('')}</div>`;
  const sc = $('#stories');
  if (pilObs) pilObs.disconnect();
  pilObs = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting && e.intersectionRatio > 0.6) {
      const i = +e.target.dataset.i; pilIni = i;
      $$('#sdots i').forEach((d, k) => d.classList.toggle('on', k <= i));
      if (!st.vistos.includes(i)) { st.vistos.push(i); save(); }
    }
  }, { root: sc, threshold: [0.6] });
  $$('.story', sc).forEach(s => pilObs.observe(s));
  const alvo = $$('.story', sc)[pilIni];
  if (alvo) requestAnimationFrame(() => { sc.scrollLeft = alvo.offsetLeft - sc.offsetLeft - (sc.clientWidth - alvo.clientWidth) / 2; });
};
function pilMove(d) { const sc = $('#stories'); if (!sc) return; const n = C.pilulas.length; pilIni = Math.max(0, Math.min(n - 1, pilIni + d)); const a = $$('.story', sc)[pilIni]; if (a) a.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); }

/* ---------- desempenho ---------- */
V.desempenho = () => {
  const g = geral(), pd = porDisc(), ret = retencao(), fr = fracos().slice(0, 4);
  let tq = 0; for (const a of Object.values(st.ativ)) tq += a.c || 0;
  const dias = []; for (let i = 27; i >= 0; i--) { const d = somaDias(hoje(), -i), a = st.ativ[d] || {}, v = (a.q || 0) + (a.c || 0); dias.push({ d, v }); }
  const lv = v => v === 0 ? '' : v < 10 ? 'l1' : v < 30 ? 'l2' : 'l3';
  main.innerHTML = `<div class="head"><div><h1>${t('Desempenho')}</h1><p>${g.n ? t('Você acerta {acc}% das {n} questões que já respondeu.', { acc: g.acc, n: g.n }) : t('Responda questões e revise flashcards para ver sua evolução aqui.')}</p></div></div>
  <div class="kpis"><button type="button" class="kpi link" data-act="verresp" title="${t('Ver as questões que você respondeu')}"><b>${g.n}</b><span>${t('questões respondidas ›')}</span></button><div class="kpi"><b>${g.acc}%</b><span>${t('de acerto (última tentativa)')}</span></div><div class="kpi"><b>${tq}</b><span>${t('revisões de flashcard')}</span></div><div class="kpi"><b>${ret.c ? ret.p + '%' : '—'}</b><span>${t('retenção em 30 dias')}</span></div><div class="kpi"><b>${sequencia()}</b><span>${t('dias seguidos')}</span></div></div>
  <section class="sec grid g2">
    <div class="card"><h2 style="margin-bottom:10px">${t('Acerto por disciplina')}</h2>${pd.length ? pd.map(x => `<div class="brow"><span class="tag"><i class="dot" style="background:${disc(x.id).cor}"></i>${esc(disc(x.id).nome)}</span><div class="bar"><i style="width:${x.acc}%;background:${x.acc >= 70 ? 'var(--ok)' : x.acc >= 50 ? 'var(--acc)' : 'var(--err)'}"></i></div><span class="n">${x.acc}% <span class="small">(${x.n})</span></span></div>`).join('') : `<p class="mut">${t('Sem respostas ainda.')}</p>`}</div>
    <div class="card"><h2 style="margin-bottom:10px">${t('Últimos 28 dias')}</h2><div class="heat">${dias.map(x => `<i class="${lv(x.v)}" title="${t('{d}: {n} atividades', { d: dCurta(x.d), n: x.v })}"></i>`).join('')}</div><p class="small" style="margin-top:10px">${t('Cada quadrado é um dia; mais escuro = mais questões e cards.')}</p>
      <h3 style="margin-top:18px">${t('Pontos a reforçar')}</h3>${fr.length ? `<div class="grid" style="gap:8px;margin-top:8px">${fr.map(x => `<div class="row"><span class="tag"><i class="dot" style="background:${disc(x.id).cor}"></i>${esc(disc(x.id).nome)} · ${x.acc}%</span><span class="sp"></span><button type="button" class="btn sm" data-act="treinar" data-d="${x.id}">${t('Treinar')}</button></div>`).join('')}</div>` : `<p class="mut" style="margin-top:6px">${t('Nenhuma disciplina abaixo de 80% com 2 ou mais questões.')}</p>`}</div>
  </section>
  <section class="sec"><h2>${t('Simulados')}</h2>${st.sims.length ? `<div class="card">${st.sims.slice(-8).map((x, i) => `<div class="brow"><span>${t('{d} · {n} questões', { d: dCurta(x.d), n: x.n })}</span><div class="bar"><i style="width:${pct(x.a, x.n)}%"></i></div><span class="n">${pct(x.a, x.n)}%</span></div>`).join('')}</div>` : `<div class="empty">${t('Nenhum simulado feito.')}</div>`}</section>`;
};

/* ---------- cronograma ---------- */
const OBJ = ['Residência', 'Concurso público', 'Provas da graduação', 'Revisão geral'];
function gerarPlano(cfg) {
  const ini = hoje(), fim = cfg.prova && cfg.prova > ini ? cfg.prova : somaDias(ini, 55), total = Math.min(difDias(ini, fim), 120);
  const ordem = DISC.map(d => d.id).concat(cfg.prio);
  const usados = new Set(); let k = 0; const dias = [];
  for (let i = 0; i <= total; i++) {
    const d = somaDias(ini, i), wd = new Date(d + 'T12:00:00').getDay();
    if (!cfg.dias.includes(wd)) continue;
    const t = [], resta = difDias(d, fim);
    if (cfg.prova && resta > 0 && resta <= 7 && resta % 2 === 1) t.push({ i: 's', k: 'sim' });
    else {
      const d1 = ordem[k++ % ordem.length]; let d2 = ordem[k++ % ordem.length]; if (d2 === d1) d2 = ordem[k++ % ordem.length];
      const n = Math.max(5, Math.round(cfg.horas * 8 / 2));
      t.push({ i: 'a', k: 'q', d: d1, n }, { i: 'b', k: 'q', d: d2, n });
      const r = RES().find(r => (r.disc === d1 || r.disc === d2) && !usados.has(r.id));
      if (r) { usados.add(r.id); t.push({ i: 'r', k: 'res', r: r.id }); }
    }
    t.push({ i: 'f', k: 'fc' });
    dias.push({ d, t });
  }
  return { cfg, dias, feitos: {} };
}
function tarefaTxt(tk) {
  if (tk.k === 'q') return t('{n} questões de {nome}', { n: tk.n, nome: disc(tk.d).nome });
  if (tk.k === 'res') { const r = RES().find(x => x.id === tk.r); return t('Ler resumo: {titulo}', { titulo: r ? r.titulo : t('tema') }); }
  if (tk.k === 'sim') return t('Simulado de 20 questões');
  return t('Revisar os flashcards do dia');
}
function tarefasHTML(dia) {
  return `<ul class="tasks">${dia.t.map(tk => { const id = dia.d + tk.i, ok = !!st.plano.feitos[id]; return `<li class="${ok ? 'done' : ''}"><input type="checkbox" data-chg="task" data-id="${id}" ${ok ? 'checked' : ''} aria-label="${t('Concluída')}"><span style="flex:1">${esc(tarefaTxt(tk))}</span>${dia.d <= hoje() && !ok ? `<button type="button" class="btn sm" data-act="fazer" data-dia="${dia.d}" data-t="${tk.i}">${t('Fazer')}</button>` : ''}</li>`; }).join('')}</ul>`;
}
V.cronograma = () => {
  const P = st.plano, R = ui.cr;
  if (!P || R.edit) {
    const c = R.cfg || (P ? { ...P.cfg, prio: P.cfg.prio.slice(), dias: P.cfg.dias.slice() } : { obj: 'Residência', prova: '', horas: 2, dias: [1, 2, 3, 4, 5], prio: [] });
    R.cfg = c;
    main.innerHTML = `<div class="head"><div><h1>${t('Cronograma de estudos')}</h1><p>${t('Diga quando é a prova e quanto tempo você tem; o plano distribui questões, resumos, flashcards e simulados até lá.')}</p></div></div>
    <form class="card grid" style="gap:16px" data-form="plano">
      <div class="filters" style="margin:0"><label class="f">${t('Objetivo')}<select name="obj">${OBJ.map(o => `<option value="${o}" ${c.obj === o ? 'selected' : ''}>${t(o)}</option>`).join('')}</select></label>
      <label class="f">${t('Data da prova')}<input type="date" name="prova" value="${esc(c.prova)}" min="${somaDias(hoje(), 1)}"></label>
      <label class="f">${t('Horas por dia')}<select name="horas">${[1, 2, 3, 4, 5, 6].map(h => `<option value="${h}" ${+c.horas === h ? 'selected' : ''}>${t('{n} h', { n: h })}</option>`).join('')}</select></label></div>
      <div><h3>${t('Dias de estudo')}</h3><div class="row" style="margin-top:8px">${[1, 2, 3, 4, 5, 6, 0].map(w => `<button type="button" class="chip" data-act="crdia" data-w="${w}" aria-pressed="${c.dias.includes(w)}">${t(DSEM[w])}</button>`).join('')}</div></div>
      <div><h3>${t('Disciplinas prioritárias')}</h3><p class="small" style="margin:4px 0 8px">${t('Aparecem com o dobro de frequência.')}</p><div class="row">${DISC.map(d => `<button type="button" class="chip" data-act="crprio" data-d="${d.id}" aria-pressed="${c.prio.includes(d.id)}"><i class="dot" style="background:${d.cor}"></i>${esc(d.nome)}</button>`).join('')}</div></div>
      <p class="small">${t('Sem data de prova, o plano cobre as próximas 8 semanas.')}</p>
      <div class="row"><button class="btn pri">${P ? t('Gerar novo plano') : t('Gerar cronograma')}</button>${P ? `<button type="button" class="btn ghost" data-act="crcancel">${t('Cancelar')}</button>` : ''}</div>
    </form>`;
    return;
  }
  const tot = P.dias.reduce((s, d) => s + d.t.length, 0), feitos = Object.keys(P.feitos).length;
  const base = new Date(hoje() + 'T12:00:00'); const seg = somaDias(hoje(), -((base.getDay() + 6) % 7) + R.sem * 7);
  const semana = []; for (let i = 0; i < 7; i++) semana.push(somaDias(seg, i));
  const falta = P.cfg.prova ? difDias(hoje(), P.cfg.prova) : null;
  main.innerHTML = `<div class="head"><div><h1>${t('Cronograma')}</h1><p>${esc(t(P.cfg.obj))}${falta !== null ? ' · ' + t(falta === 1 ? 'prova em {n} dia ({d})' : 'prova em {n} dias ({d})', { n: falta, d: dCurta(P.cfg.prova) }) : ''} · ${t('{n} h por dia', { n: P.cfg.horas })}</p></div><div class="row"><button type="button" class="btn" data-act="credit">${t('Editar plano')}</button></div></div>
  <div class="card"><div class="row"><b>${t('{p}% concluído', { p: pct(feitos, tot) })}</b><span class="small">${t('{a} de {b} tarefas', { a: feitos, b: tot })}</span></div><div class="bar" style="margin-top:8px"><i style="width:${pct(feitos, tot)}%"></i></div></div>
  <div class="row" style="margin:22px 0 6px"><button type="button" class="btn sm" data-act="crsem" data-d="-1" aria-label="${t('Semana anterior')}">${ic('back')}</button><h2>${t('{a} a {b}', { a: dCurta(semana[0]), b: dCurta(semana[6]) })}</h2><button type="button" class="btn sm" data-act="crsem" data-d="1" aria-label="${t('Próxima semana')}">${ic('next')}</button>${R.sem ? `<button type="button" class="btn ghost sm" data-act="crsem" data-d="0">${t('Hoje')}</button>` : ''}</div>
  <div class="week">${semana.map(d => { const dia = P.dias.find(x => x.d === d); return `<div class="day ${d === hoje() ? 'is-today' : ''}"><div class="when">${dSem(d)}<small>${dCurta(d)}${d === hoje() ? ' · ' + t('hoje') : ''}</small></div><div>${dia ? tarefasHTML(dia) : `<p class="mut">${d < P.dias[0]?.d || d > P.dias[P.dias.length - 1]?.d ? t('Fora do período do plano') : t('Descanso')}</p>`}</div></div>`; }).join('')}</div>
  <div style="margin-top:22px">${R.conf ? `<div class="confirm"><span>${t('Apagar o cronograma e o progresso das tarefas?')}</span><button type="button" class="btn sm" style="color:var(--err)" data-act="crdelok">${t('Apagar')}</button><button type="button" class="btn sm" data-act="crdelno">${t('Cancelar')}</button></div>` : `<button type="button" class="btn ghost sm" style="color:var(--err)" data-act="crdel">${t('Apagar cronograma')}</button>`}</div>`;
};

/* ---------- assistente ---------- */
function ctxQuestao(q) { return t('Questão de {disc} ({assunto}):', { disc: disc(q.disc).nome, assunto: q.assunto }) + `\n${q.enunciado}\n${q.alts.map((a, i) => L[i] + ') ' + a).join('\n')}\n` + t('Gabarito: {g}.', { g: L[q.correta] }) + (q.explicacao ? '\n' + t('Comentário do banco: {txt}', { txt: q.explicacao }) : ''); }
V.assistente = () => {
  const A = ui.ia;
  if (!iaOn) {
    main.innerHTML = `<div class="head"><div><h1>${t('Cúspide IA')}</h1><p>${t('Tutora que explica questões, tira dúvidas e cria questões parecidas.')}</p></div></div><div class="card"><p>${t('A assistente ainda não está ativada neste servidor.')}</p></div>`;
    return;
  }
  const sug = [t('Explique a classificação de Kennedy com exemplos'), t('Diferença entre cisto dentígero e queratocisto'), t('Como calcular a dose máxima de articaína?'), t('Crie 3 perguntas rápidas de endodontia')];
  main.innerHTML = `<div class="head"><div><h1>${t('Cúspide IA')}</h1><p>${t('Pergunte qualquer coisa de odontologia. Confira condutas clínicas em fontes oficiais.')}</p></div>${A.msgs.length ? `<button type="button" class="btn ghost sm" data-act="ianova">${t('Nova conversa')}</button>` : ''}</div>
  <div class="chat">${A.ctx ? `<div class="expl small"><b>${t('Contexto:')}</b> ${esc(A.ctx.slice(0, 220))}${A.ctx.length > 220 ? '…' : ''}</div>` : ''}
    <div class="msgs" id="msgs">${A.msgs.map((m, k) => m.gq ? genqHTML(m, k) : `<div class="msg ${m.r} ${m.wait ? 'wait' : ''}">${esc(m.t || (m.wait ? t('Pensando…') : ''))}</div>${relHTML(m, k)}`).join('')}</div>
    ${A.msgs.length ? '' : `<div class="row">${sug.map(s => `<button type="button" class="chip" data-act="iasug">${esc(s)}</button>`).join('')}</div>`}
    <form class="compose" data-form="ia"><div class="caixa"><textarea name="t" id="iain" rows="1" placeholder="${t('Escreva sua dúvida (Enter envia, Shift+Enter quebra a linha)')}" maxlength="4000" ${A.busy ? 'disabled' : ''}></textarea><button class="enviar" title="${t('Enviar')}" aria-label="${t('Enviar')}" ${A.busy ? 'disabled' : ''}>${ic('send')}</button></div></form>
  </div>`;
  const ms = $('#msgs'); if (ms && ms.lastElementChild) ms.lastElementChild.scrollIntoView({ block: 'nearest' });
};
function genqHTML(m, k) {
  const g = m.gq, done = m.ans !== undefined && m.ans !== null;
  return `<div class="genq"><b>${t('Questão gerada pela IA')}</b><p>${esc(g.enunciado)}</p><div class="alts">${g.alternativas.map((al, i) => `<button type="button" class="alt ${done ? (i === g.correta ? 'ok' : i === m.ans ? 'err' : '') : ''}" data-act="gqresp" data-m="${k}" data-i="${i}" ${done ? 'disabled' : ''}><span class="l">${L[i]}</span><span>${esc(al)}</span></button>`).join('')}</div>${done ? `<div class="expl">${esc(g.explicacao)}</div>${m.salva ? `<p class="small">${t('Salva no seu banco de questões.')}</p>` : `<button type="button" class="btn sm" data-act="gqsalva" data-m="${k}">${t('Salvar no meu banco')}</button>`}` : ''}</div>`;
}
async function iaEnvia(texto) {
  const A = ui.ia; if (!iaOn || A.busy || !texto.trim()) return;
  A.msgs.push({ r: 'u', t: texto.trim() });
  const mensagens = A.msgs.filter(m => !m.gq && !m.wait && m.t).map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t }));
  const alvo = { r: 'a', t: '', wait: true }; A.msgs.push(alvo); A.busy = true;
  if (cur !== 'assistente') location.hash = 'assistente'; else render();
  try { alvo.t = (await api('/ia/chat', { method: 'POST', body: { mensagens, contexto: A.ctx || undefined } })).texto; alvo.rel = qRelacionadas(texto, alvo.t); }
  catch (e) { alvo.t = e.message || t('Não consegui responder agora. Tente de novo.'); alvo.erro = true; }
  alvo.wait = false; A.busy = false; if (cur === 'assistente') render();
}
// Questões do banco sobre o assunto da conversa: palavras da pergunta pesam 3, as da resposta 1.
// ponytail: busca por palavras (sem sinônimos nem embeddings); trocar por busca semântica se errar muito.
const PARADAS = new Set('para pela pelo pelos pelas como qual quais quando onde porque entre sobre explique explica diferenca crie criar perguntas rapidas exemplos exemplo calcular calculo maxima maximo esta este essa esse isso isto sendo cada mais menos muito muita tambem pode podem deve devem seja sejam fazer feito questao questoes alternativa alternativas correta incorreta resposta paciente tratamento caso uma umas uns dos das nos nas aos com sem que ser sao tem hoje voce por mas sua seu ele ela ate era foi via tipo tipos'.split(' '));
const semAcento = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const termos = s => [...new Set(semAcento(s).match(/[a-z0-9]{3,}/g) || [])].filter(t => !PARADAS.has(t)).map(t => t.length > 5 ? t.replace(/s$/, '') : t);
function qRelacionadas(pergunta, resposta, max = 3) {
  const tp = termos(pergunta), tr = termos(resposta).filter(t => !tp.includes(t)).slice(0, 40);
  if (!tp.length && !tr.length) return [];
  // Siglas e palavras curtas (SUS, ATM, dor) só valem como palavra inteira
  const teste = t => t.length <= 4 ? (re => s => re.test(s))(new RegExp('\\b' + t + '\\b')) : s => s.includes(t);
  const fp = tp.map(teste), fr = tr.map(teste);
  const notas = [];
  for (const q of QS()) {
    const txt = semAcento(disc(q.disc).nome + ' ' + q.assunto + ' ' + semImg(q.enunciado) + ' ' + q.alts.join(' '));
    let n = 0, daPergunta = 0;
    for (const f of fp) if (f(txt)) { n += 3; daPergunta++; }
    for (const f of fr) if (f(txt)) n += 1;
    // Precisa bater com a pergunta (ou com várias palavras da resposta, quando a pergunta é vaga)
    if ((daPergunta && n >= 3) || (!tp.length && n >= 4)) notas.push([n, q.id]);
  }
  return notas.sort((a, b) => b[0] - a[0]).slice(0, max).map(x => x[1]);
}
function relHTML(m, k) {
  const l = (m.rel || []).map(qById).filter(Boolean);
  if (!l.length) return '';
  return `<div class="rel"><b class="small">${t('Questões sobre o assunto')}</b>${l.map((q, i) => `<button type="button" class="qrow" data-act="iarel" data-m="${k}" data-i="${i}"><i class="dot" style="background:${disc(q.disc).cor}"></i><span><span class="t">${esc(semImg(q.enunciado))}</span><span class="small">${esc(disc(q.disc).nome)} · ${esc(q.assunto)}${q.fonte && q.fonte.banca ? ` · ${esc(q.fonte.banca)}${q.fonte.ano ? ' ' + q.fonte.ano : ''}` : ''}</span></span></button>`).join('')}</div>`;
}
async function iaSimilar(q) {
  const A = ui.ia; if (!iaOn || A.busy) return;
  A.ctx = ctxQuestao(q); A.discCtx = q.disc;
  A.msgs.push({ r: 'u', t: t('Crie uma questão parecida com esta.') }); A.msgs.push({ r: 'a', t: '', wait: true }); A.busy = true;
  location.hash = 'assistente'; if (cur === 'assistente') render();
  const alvo = A.msgs[A.msgs.length - 1];
  try {
    const v = await api('/ia/questao', { method: 'POST', body: { contexto: A.ctx } });
    A.msgs[A.msgs.length - 1] = { r: 'a', gq: v, ans: null };
  } catch (e) { alvo.t = e.message || t('Não consegui gerar a questão agora. Tente de novo.'); alvo.erro = true; alvo.wait = false; }
  A.busy = false; if (cur === 'assistente') render();
}

/* ---------- minha conta ---------- */
const OBJETIVOS = ['Graduação', 'Residência', 'Concurso público', 'Especialização', 'Revisão geral'];
V.conta = () => {
  const I = ui.imp;
  main.innerHTML = `<div class="head"><div><h1>${t('Minha conta')}</h1><p>${esc(aluno.email)}</p></div><button type="button" class="btn" data-act="sair">${t('Sair')}</button></div>
  <div class="grid g2">
    <form class="card grid" style="gap:12px" data-form="perfil"><h2>${t('Dados')}</h2>
      <label class="f">${t('Nome')}<input type="text" name="nome" value="${esc(aluno.nome)}" required maxlength="120"></label>
      <label class="f">${t('Objetivo')}<select name="objetivo"><option value="">${t('Não informado')}</option>${OBJETIVOS.map(o => `<option value="${o}" ${aluno.objetivo === o ? 'selected' : ''}>${t(o)}</option>`).join('')}</select></label>
      <button class="btn pri">${t('Salvar')}</button>${I.msgPerfil ? `<p role="status" class="small">${esc(I.msgPerfil)}</p>` : ''}</form>
    <form class="card grid" style="gap:12px" data-form="senha"><h2>${t('Trocar senha')}</h2>
      <label class="f">${t('Senha atual')}<input type="password" name="atual" required autocomplete="current-password" style="min-height:44px;border:1px solid var(--line);border-radius:10px;padding:8px 12px;font-size:14.5px;background:var(--card)"></label>
      <label class="f">${t('Nova senha (mínimo 6)')}<input type="password" name="nova" required minlength="6" autocomplete="new-password" style="min-height:44px;border:1px solid var(--line);border-radius:10px;padding:8px 12px;font-size:14.5px;background:var(--card)"></label>
      <button class="btn">${t('Trocar senha')}</button>${I.msgSenha ? `<p role="status" class="small">${esc(I.msgSenha)}</p>` : ''}</form>
  </div>
  <section class="sec card"><h2>${t('Idioma')}</h2><p class="mut" style="margin:6px 0 12px">${t('Idioma do app e do conteúdo de estudo.')}</p>${seletorIdioma()}</section><section class="sec card"><h2>${t('Aparência')}</h2><p class="mut" style="margin:6px 0 12px">${t('Vale só para este aparelho. Automático segue o tema do sistema.')}</p>
    <div class="row">${[['', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([v, n]) => `<button type="button" class="chip" data-act="tema" data-v="${v}" aria-pressed="${(document.documentElement.dataset.theme || '') === v}">${t(n)}</button>`).join('')}</div></section>
  <section class="sec card"><h2>${t('Seu progresso')}</h2><p class="mut" style="margin:6px 0 12px">${t(SYNC[modo])}. ${t('Copie uma cópia em JSON ou recomece do zero.')}</p>
    <div class="row"><button type="button" class="btn" data-act="copiarprog">${t('Copiar progresso (JSON)')}</button>${I.conf === 'zerar' ? `<div class="confirm"><span>${t('Apagar respostas, flashcards, simulados e cronograma?')}</span><button type="button" class="btn sm" style="color:var(--err)" data-act="zerarok">${t('Apagar tudo')}</button><button type="button" class="btn sm" data-act="cancconf">${t('Cancelar')}</button></div>` : `<button type="button" class="btn ghost" style="color:var(--err)" data-act="zerar">${t('Zerar progresso')}</button>`}</div></section>`;
};

/* ---------- assinatura ---------- */
const brl = v => Number(v).toLocaleString(loc(), { style: 'currency', currency: 'BRL' });
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const diaAntes = d => somaDias(d, -1);
/** Faixa no Início: teste grátis acabando ou versão gratuita */
function avisoAcesso() {
  const A = acesso;
  if (A.motivo === 'teste') { const n = diasEntre(A.hoje, A.teste_ate); return `<div class="aviso-ass"><span>${ic('card')}${n === 1 ? t('Teste grátis: último dia de acesso completo.') : t('Teste grátis: faltam {n} dias de acesso completo.', { n })}</span><a class="btn sm pri" href="#assinatura">${t('Assinar')}</a></div>`; }
  if (A.motivo === 'amostra') return `<div class="aviso-ass"><span>${ic('card')}${t('Versão gratuita: parte do conteúdo e {n} questões por dia, sem a Cúspide IA.', { n: A.questoesDia })}</span><a class="btn sm pri" href="#assinatura">${t('Assinar e liberar tudo')}</a></div>`;
  return '';
}
/** Versão gratuita: barra a resposta depois de N questões no dia */
function limiteAmostra() {
  if (acesso.motivo !== 'amostra' || ((st.ativ[hoje()] || {}).q || 0) < acesso.questoesDia) return false;
  toast(t('Limite de {n} questões por dia da versão gratuita. Assine para continuar hoje.', { n: acesso.questoesDia }));
  location.hash = 'assinatura';
  return true;
}
/** Relê a situação de acesso (depois de pagar ou cancelar) e o conteúdo, se mudou */
async function atualizaAcesso() {
  const antes = acesso.liberado, me = await api('/me');
  acesso = me.acesso; iaOn = !!me.ia && acesso.liberado;
  if (antes !== acesso.liberado) { C = await api('/conteudo'); DISC = C.disciplinas; }
}
function carregaAss() {
  const S = ui.ass; S.carregando = true;
  Promise.all([api('/assinatura'), atualizaAcesso()]).then(([d]) => { S.dados = d; }).catch(e => { S.dados = { erro: e.message }; }).finally(() => { S.carregando = false; if (cur === 'assinatura') render(); });
}
V.assinatura = () => {
  const S = ui.ass, D = S.dados;
  if (!D && !S.carregando) carregaAss();
  const head = `<div class="head"><div><h1>${t('Assinatura')}</h1><p>${t('Acesso completo a questões, simulados, flashcards, resumos e Cúspide IA.')}</p></div>${D && !D.erro ? `<button type="button" class="btn sm" data-act="assatualiza">${t('Atualizar')}</button>` : ''}</div>`;
  if (!D) { main.innerHTML = head + `<p class="mut">${t('Carregando…')}</p>`; return; }
  if (D.erro) { main.innerHTML = head + `<div class="empty">${esc(D.erro)}</div>`; return; }
  const A = D.acesso, s = A.assinatura, P = s ? D.planos.find(p => p.id === s.plano) : null;
  let situacao;
  if (A.motivo === 'livre') situacao = t('A cobrança não está ativada neste servidor: o acesso completo está liberado para todos.');
  else if (A.motivo === 'equipe') situacao = t('Professores e administradores têm acesso completo, sem assinatura.');
  else if (s && s.status === 'pendente') situacao = t('Aguardando o pagamento do plano <b>{plano}</b> ({valor}).', { plano: esc(t(P.nome)), valor: brl(s.valor) }) + ' ' + (A.motivo === 'assinatura' ? t('Seu acesso já pago continua até <b>{data}</b>; a primeira cobrança vence nessa data.', { data: dataBr(A.pago_ate) }) : t('Assim que o Asaas confirmar, o acesso é liberado.') + (A.motivo === 'teste' ? ' ' + t('Seu teste grátis continua até {data}.', { data: dataBr(diaAntes(A.teste_ate)) }) : ''));
  else if (A.motivo === 'assinatura') situacao = s.plano === 'avulso' ? t('Mês avulso pago. Acesso até <b>{data}</b>, sem renovação. Para continuar depois disso, compre outro mês ou assine; a cobrança só vence nessa data.', { data: dataBr(A.pago_ate) })
    : s.status === 'cancelada' ? t('Assinatura cancelada. Seu acesso continua até <b>{data}</b>. Assinando de novo, a primeira cobrança só vence nessa data.', { data: dataBr(A.pago_ate) })
    : s.status === 'atrasada' ? t('Pagamento em atraso. Acesso até <b>{data}</b>; pague a fatura para não perder o acesso.', { data: dataBr(s.valido_ate) })
    : t('Plano <b>{plano}</b> ativo ({valor}). Acesso garantido até <b>{data}</b>; renova automaticamente.', { plano: esc(t(P.nome)), valor: brl(s.valor), data: dataBr(s.valido_ate) });
  else if (A.motivo === 'teste') situacao = t('Você está no teste grátis, com acesso completo até <b>{data}</b>. Assinando agora, a primeira cobrança vence no fim do teste.', { data: dataBr(diaAntes(A.teste_ate)) });
  else situacao = t('Seu teste grátis acabou. Na versão gratuita você tem parte do conteúdo e {n} questões por dia, sem a Cúspide IA.', { n: acesso.questoesDia });
  const fatura = s && s.fatura_url && s.status !== 'cancelada' ? `<a class="btn pri" href="${esc(s.fatura_url)}" target="_blank" rel="noopener">${t('Pagar fatura')}</a>` : '';
  const podeAssinar = D.cobranca && ['teste', 'amostra', 'assinatura'].includes(A.motivo) && (!s || s.plano === 'avulso' || s.status === 'pendente' || s.status === 'cancelada');
  const podeCancelar = s && s.plano !== 'avulso' && ['ativa', 'atrasada'].includes(s.status);
  main.innerHTML = head + `<section class="card"><h2>${t('Situação')}</h2><p style="margin-top:8px">${situacao}</p>
    ${fatura || podeCancelar ? `<div class="row" style="margin-top:14px">${fatura}${podeCancelar ? (S.conf ? `<span class="confirm"><span>${t('Cancelar a renovação? O acesso continua até o fim do período pago.')}</span><button type="button" class="btn sm" style="color:var(--err)" data-act="asscancelaok">${t('Cancelar assinatura')}</button><button type="button" class="btn sm" data-act="asscancelano">${t('Voltar')}</button></span>` : `<button type="button" class="btn ghost" style="color:var(--err)" data-act="asscancela">${t('Cancelar assinatura')}</button>`) : ''}</div>` : ''}</section>
  ${podeAssinar ? `<section class="sec"><h2>${s && s.status === 'pendente' ? t('Trocar de plano') : t('Escolha seu plano')}</h2><p class="small" style="margin:4px 0 12px">${t('Pagamento na página segura do Asaas. As assinaturas são no cartão de crédito, renovam sozinhas no mesmo cartão e podem ser canceladas quando quiser; o mês avulso é pago uma vez só, por Pix, boleto ou cartão.')}</p>
    ${D.temCpf ? '' : `<label class="f" style="max-width:260px;margin-bottom:14px">${t('CPF (exigido para emitir a cobrança)')}<input type="text" id="asscpf" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="000.000.000-00" required></label>`}
    <div class="planos">${D.planos.map(p => `<div class="card plano"><h3>${esc(t(p.nome))}</h3><p class="preco">${brl(p.valor)}</p><p class="small">${p.id === 'avulso' ? t('pagamento único, não renova · Pix, boleto ou cartão') : (p.meses === 1 ? t('por mês') : t('a cada {n} meses · equivale a {v}/mês', { n: p.meses, v: brl(p.valor / p.meses) })) + ' · ' + t('cartão de crédito, renova sozinho')}</p>
      <button type="button" class="btn ${p.id === 'anual' ? 'pri' : ''}" data-act="assina" data-p="${p.id}" ${S.enviando ? 'disabled' : ''}>${S.enviando === p.id ? t('Gerando cobrança…') : s && s.plano === p.id && s.status === 'pendente' ? t('Gerar nova fatura') : p.id === 'avulso' ? t('Comprar 1 mês') : t('Assinar')}</button></div>`).join('')}</div></section>` : ''}
  ${D.pagamentos.length ? `<section class="sec card"><h2>${t('Pagamentos')}</h2><table class="stack" style="margin-top:10px"><thead><tr><th style="text-align:center">${t('Vencimento')}</th><th style="text-align:right">${t('Valor')}</th><th>${t('Forma')}</th><th>${t('Situação')}</th><th style="text-align:center">${t('Pago em')}</th><th></th></tr></thead><tbody>${D.pagamentos.map(p => `<tr><td style="text-align:center">${dataBr(p.vencimento)}</td><td class="num">${brl(p.valor)}</td><td>${t(({ PIX: 'Pix', BOLETO: 'Boleto', CREDIT_CARD: 'Cartão' })[p.forma] || '—')}</td><td>${t(({ PENDING: 'Aguardando', RECEIVED: 'Pago', CONFIRMED: 'Pago', RECEIVED_IN_CASH: 'Pago', OVERDUE: 'Vencido', REFUNDED: 'Estornado' })[p.status] || esc(p.status))}</td><td style="text-align:center">${dataBr(p.pago_em)}</td><td style="text-align:right">${p.fatura_url ? `<a href="${esc(p.fatura_url)}" target="_blank" rel="noopener">${t('Fatura')}</a>` : ''}</td></tr>`).join('')}</tbody></table></section>` : ''}`;
};

/* ---------- minhas questões (professor parceiro) ---------- */
const STATUS_Q = { rascunho: ['Rascunho', 'new'], em_revisao: ['Em revisão', 'warn'], publicada: ['Publicada', 'ok'], recusada: ['Recusada', 'err'] };
const NIVEIS_Q = ['Graduação', 'Residência', 'Concurso', 'Especialização'];
const stQ = s => `<span class="st ${STATUS_Q[s][1]}">${t(STATUS_Q[s][0])}</span>`;
const dataBr = s => !s ? '' : idioma === 'en' ? new Date(s.slice(0, 10) + 'T12:00:00').toLocaleDateString(loc()) : `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
/** Questão inteira com o gabarito e os comentários (revisão e questão publicada) */
const qPreview = q => `<p class="enun">${fmt(q.enunciado)}</p>
  <div class="alts">${q.alts.map((al, i) => `<div class="alt ${i === q.correta ? 'ok' : ''}"><span class="l">${L[i]}</span><span>${fmt(al)}${q.coment[i] ? `<span class="cm" style="display:block">${fmt(q.coment[i])}</span>` : ''}</span></div>`).join('')}</div>
  ${q.explicacao ? `<div class="expl"><b>${t('Comentário')}</b><p style="margin-top:4px">${fmt(q.explicacao)}</p></div>` : ''}`;
function carregaAut() {
  const A = ui.aut; A.carregando = true;
  api('/prof/questoes').then(r => { A.lista = r.questoes; }).catch(e => { A.lista = []; toast(e.message); }).finally(() => { A.carregando = false; if (cur === 'autoria' && !A.edit) render(); });
}
V.autoria = () => {
  if (!aluno.professor) { location.hash = 'inicio'; return; }
  const A = ui.aut;
  if (A.edit) { editorQ(); return; }
  if (!A.lista && !A.carregando) carregaAut();
  const todas = A.lista || [], l = todas.filter(q => !A.filtro || q.status === A.filtro);
  const filtros = [['', t('Todas'), todas.length], ...Object.entries(STATUS_Q).map(([k, v]) => [k, t(v[0]), todas.filter(q => q.status === k).length])];
  main.innerHTML = `<div class="head"><div><h1>${t('Minhas questões')}</h1><p>${t('Depois de aprovadas na revisão, entram no banco de todos os alunos com o seu nome.')}</p></div><button type="button" class="btn pri" data-act="autnova">${t('Nova questão')}</button></div>
  <div class="row" style="margin-bottom:14px">${filtros.map(([k, n, c]) => `<button type="button" class="chip" data-act="autfiltro" data-v="${k}" aria-pressed="${A.filtro === k}">${n} <b>${c}</b></button>`).join('')}</div>
  ${!A.lista ? `<p class="mut">${t('Carregando…')}</p>` : l.length ? `<div class="qlist">${l.map(q => `<button type="button" class="qrow" data-act="autabre" data-id="${esc(q.id)}"><i class="dot" style="background:${disc(q.disc).cor}"></i><span><span class="t">${esc(semImg(q.enunciado))}</span><span class="small">${esc(disc(q.disc).nome)} · ${esc(q.assunto)} · ${esc(t(q.nivel))} · ${dataBr(q.atualizado)}${q.status === 'recusada' && q.motivo ? ` · <b style="color:var(--err)">${t('Motivo: {motivo}', { motivo: esc(q.motivo) })}</b>` : ''}</span></span>${stQ(q.status)}</button>`).join('')}</div>`
    : `<div class="empty">${todas.length ? t('Nenhuma questão nesta situação.') : t('Você ainda não escreveu questões. Clique em "Nova questão".')}</div>`}`;
};
function editorQ() {
  const A = ui.aut, q = A.edit, nova = !q.id;
  const topo = `<div class="head"><div><button type="button" class="btn ghost sm" data-act="autvolta">${ic('back')}${t('Minhas questões')}</button><h1 style="margin-top:8px">${nova ? t('Nova questão') : t('Editar questão')}</h1></div>${nova ? '' : stQ(q.status)}</div>`;
  if (q.status === 'publicada') {
    main.innerHTML = topo + `<div class="card"><div class="row"><span class="tag"><i class="dot" style="background:${disc(q.disc).cor}"></i>${esc(disc(q.disc).nome)}</span><span class="tag">· ${esc(q.assunto)} · ${esc(t(q.nivel))}</span></div>${qPreview(q)}<p class="small" style="margin-top:12px">${t('Questão publicada: para alterar, fale com o administrador.')}</p></div>`;
    return;
  }
  const altRow = i => `<div class="altedit"><label class="certa" title="${t('Alternativa correta')}"><input type="radio" name="correta" value="${i}" ${q.correta === i ? 'checked' : ''} ${i === 0 ? 'required' : ''}><span>${L[i]}</span></label>
    <textarea name="alt${i}" placeholder="${i < 2 ? t('Alternativa {l}', { l: L[i] }) : t('Alternativa {l} (opcional)', { l: L[i] })}" ${i < 2 ? 'required' : ''} maxlength="1000">${esc(q.alts[i] || '')}</textarea>
    <textarea name="com${i}" placeholder="${t('Por que está certa ou errada (opcional)')}" maxlength="2000">${esc(q.coment[i] || '')}</textarea></div>`;
  main.innerHTML = topo + `${q.status === 'recusada' && q.motivo ? `<div class="confirm" style="background:var(--errbg);margin-bottom:14px"><b style="color:var(--err)">${t('Recusada na revisão:')}</b><span>${esc(q.motivo)}</span></div>` : ''}
  <form class="card grid" style="gap:14px" data-form="autq">
    <div class="filters" style="margin:0">
      <label class="f">${t('Disciplina')}<select name="disc" required>${DISC.map(d => `<option value="${d.id}" ${q.disc === d.id ? 'selected' : ''}>${esc(d.nome)}</option>`).join('')}</select></label>
      <label class="f">${t('Assunto')}<input type="text" name="assunto" value="${esc(q.assunto)}" maxlength="120" placeholder="${t('Ex.: Irrigação')}" required></label>
      <label class="f">${t('Nível')}<select name="nivel">${NIVEIS_Q.map(n => `<option value="${n}" ${q.nivel === n ? 'selected' : ''}>${t(n)}</option>`).join('')}</select></label>
      <label class="f">${t('Dificuldade')}<select name="dif">${[1, 2, 3].map(n => `<option value="${n}" ${q.dif === n ? 'selected' : ''}>${t(DIFS[n])}</option>`).join('')}</select></label>
    </div>
    <label class="f">${t('Enunciado')}<textarea name="enunciado" required maxlength="5000" style="min-height:110px">${esc(q.enunciado)}</textarea></label>
    <div><b>${t('Alternativas')}</b><p class="small" style="margin:2px 0 8px">${t('Marque a bolinha da correta. Use **texto** para negrito.')}</p><div class="grid" style="gap:8px">${[0, 1, 2, 3, 4].map(altRow).join('')}</div></div>
    <label class="f">${t('Comentário geral (opcional)')}<textarea name="explicacao" maxlength="5000">${esc(q.explicacao)}</textarea></label>
    <div class="row"><button class="btn pri" name="acao" value="enviar" ${A.salvando ? 'disabled' : ''}>${t('Enviar para revisão')}</button><button class="btn" name="acao" value="rascunho" ${A.salvando ? 'disabled' : ''}>${t('Salvar rascunho')}</button><span class="sp"></span>
      ${nova ? '' : `<span id="autexc"><button type="button" class="btn ghost" style="color:var(--err)" data-act="autexc">${t('Excluir')}</button></span>`}</div>
    ${q.status === 'em_revisao' ? `<p class="small">${t('Esta questão está em revisão. Se salvar como rascunho, ela sai da fila de revisão.')}</p>` : ''}
  </form>`;
  if (nova) { const f = $('[name=assunto]'); if (f) f.focus(); }
}

/* ---------- administração ---------- */
function carregaRev() {
  const RV = ui.rev; RV.carregando = true;
  Promise.all([api(`/admin/revisao?por=${RV.por}&pagina=${RV.pagina}`), api('/admin/usuarios' + (RV.busca ? '?busca=' + encodeURIComponent(RV.busca) : ''))])
    .then(([r, u]) => {
      RV.lista = r.questoes; RV.total = r.total; RV.usu = u.usuarios;
      const pags = Math.max(1, Math.ceil(r.total / RV.por)); // aprovou a última da última página: volta uma
      if (RV.pagina > pags) { RV.pagina = pags; RV.lista = null; }
    })
    .catch(e => { RV.lista = RV.lista || []; RV.usu = RV.usu || []; toast(e.message); })
    .finally(() => { RV.carregando = false; if (cur === 'admin') render(); });
}
const EXEMPLO = JSON.stringify({ disciplinas: [{ id: 'endo', nome: 'Endodontia', cor: '#c0392b' }], questoes: [{ id: 'endo-0100', disc: 'endo', assunto: 'Irrigação', nivel: 'Graduação', dif: 2, enunciado: 'Texto do enunciado', alts: ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D', 'Alternativa E'], correta: 2, coment: ['Por que A está errada', '…', 'Por que C está certa', '…', '…'], explicacao: 'Comentário geral' }], decks: [{ id: 'd-endo-2', disc: 'endo', nome: 'Nome do baralho', cards: [['Frente', 'Verso']] }], resumos: [{ id: 'r-endo-2', disc: 'endo', titulo: 'Título', min: 5, intro: 'Introdução', secoes: [{ t: 'Seção', lista: ['item 1', 'item 2'] }, { t: 'Tabela', tabela: { cab: ['Coluna 1', 'Coluna 2'], linhas: [['a', 'b']] } }], macetes: ['Macete'], questoes: ['endo-0100'] }] }, null, 2);
/* On-line agora: atividade nos últimos 3 minutos (o navegador manda um sinal por minuto) */
function carregaOnline() {
  ui.rev.online = ui.rev.online || [];
  api('/admin/online').then(l => { ui.rev.online = l; const el = $('#online'); if (el) el.outerHTML = cardOnline(); }).catch(() => { /* tenta de novo no próximo minuto */ });
}
const haQuanto = seg => seg < 60 ? t('agora') : t('há {n} min', { n: Math.floor(seg / 60) });
function cardOnline() {
  const L = ui.rev.online || [];
  return `<section class="sec card" id="online"><h2>${t('On-line agora')} <span class="badge">${L.length}</span></h2><p class="small" style="margin:4px 0 10px">${t('Usuários com o app aberto e em uso nos últimos 3 minutos. Atualiza sozinho a cada minuto.')}</p>
    ${L.length ? `<table class="stack"><thead><tr><th>${t('Nome')}</th><th>${t('E-mail')}</th><th>${t('Perfil')}</th><th>${t('Acesso')}</th><th class="c">${t('Última atividade')}</th></tr></thead><tbody>${L.map(a => `<tr><td><i class="dot on"></i>${esc(a.nome)}</td><td>${esc(a.email)}</td><td>${t(PERFIL_A[a.perfil])}</td><td><span class="st ${ACESSO_A[a.acesso][1]}">${t(ACESSO_A[a.acesso][0])}</span></td><td class="c">${haQuanto(a.seg)}</td></tr>`).join('')}</tbody></table>` : `<p class="mut">${t('Ninguém on-line agora.')}</p>`}</section>`;
}
V.admin = () => {
  if (!aluno.admin) { location.hash = 'inicio'; return; }
  const I = ui.imp, R = I.resumo;
  if (!R && !I.carregando) { I.carregando = true; api('/admin/resumo').then(r => { I.resumo = r; }).catch(e => { I.resumo = { erro: e.message }; }).finally(() => { I.carregando = false; if (cur === 'admin') render(); }); }
  const RV = ui.rev;
  if (!RV.lista && !RV.carregando) carregaRev();
  if (!RV.online) carregaOnline();
  const k = (v, rot) => `<div class="kpi"><b>${v ?? '—'}</b><span>${t(rot)}</span></div>`;
  const pags = Math.max(1, Math.ceil(RV.total / RV.por));
  const paginacao = RV.lista && RV.total > 20 ? `<div class="row" style="margin:12px 0"><span class="small">${t('{total} questões · página {p} de {n}', { total: RV.total, p: RV.pagina, n: pags })}</span><span class="sp"></span>
    <select data-chg="revpor" aria-label="${t('Por página')}" style="width:auto">${[20, 50, 100].map(n => `<option value="${n}" ${n === RV.por ? 'selected' : ''}>${t('{n} por página', { n })}</option>`).join('')}</select>
    <button type="button" class="btn sm" data-act="revpag" data-d="-1" ${RV.pagina <= 1 ? 'disabled' : ''}>${ic('back')}${t('Anterior')}</button><button type="button" class="btn sm" data-act="revpag" data-d="1" ${RV.pagina >= pags ? 'disabled' : ''}>${t('Próxima')}${ic('next')}</button></div>` : '';
  const revisao = `<section class="sec card"><h2>${t('Revisão de questões')}${RV.total ? ` <span class="badge">${RV.total}</span>` : ''}</h2><p class="small" style="margin:4px 0 12px">${t('Questões enviadas pelos professores e questões de prova importadas. Aprovadas entram no banco de todos os alunos; recusadas voltam para o professor com o motivo (as importadas só ficam fora do banco).')}</p>
    ${paginacao}${!RV.lista ? `<p class="mut">${t('Carregando…')}</p>` : RV.lista.length ? `<div class="grid">${RV.lista.map(q => `<div class="revq">
      <div class="row"><span class="tag"><i class="dot" style="background:${disc(q.disc).cor}"></i>${esc(disc(q.disc).nome)}</span><span class="tag">· ${esc(q.assunto)} · ${esc(t(q.nivel))} · ${t(DIFS[q.dif])}</span><span class="sp"></span><span class="small">${q.autor ? t('{autor} · enviada em {data}', { autor: esc(q.autor), data: dataBr(q.enviado) }) : t('Importada em {data}', { data: dataBr(q.enviado) })}</span></div>
      ${!q.autor && fonteTxt(q) ? `<p class="small autor">${ic('book')}${esc(fonteTxt(q))}</p>` : ''}
      ${qPreview(q)}
      ${RV.recusa === q.id ? `<form class="grid" style="gap:8px;margin-top:12px" data-form="revrecusa" data-id="${esc(q.id)}"><label class="f">${q.autor ? t('Motivo da recusa (o professor vai ver)') : t('Motivo da recusa')}<textarea name="motivo" required maxlength="500"></textarea></label><div class="row"><button class="btn" style="color:var(--err)">${t('Recusar')}</button><button type="button" class="btn ghost" data-act="revcancela">${t('Cancelar')}</button></div></form>`
        : `<div class="row" style="margin-top:12px"><button type="button" class="btn pri" data-act="revaprova" data-id="${esc(q.id)}">${t('Aprovar e publicar')}</button><button type="button" class="btn" data-act="revrecusa" data-id="${esc(q.id)}">${t('Recusar…')}</button></div>`}
    </div>`).join('')}</div>${paginacao}` : `<p class="mut">${t('Nenhuma questão aguardando revisão.')}</p>`}</section>`;
  const professores = `<section class="sec card"><h2>${t('Professores parceiros')}</h2><p class="small" style="margin:4px 0 12px">${t('O professor cria a conta normalmente; depois procure pelo nome ou e-mail e torne-o professor. Ele passa a ver "Minhas questões".')}</p>
    <form class="row" data-form="usubusca" style="margin-bottom:12px"><input type="search" name="b" value="${esc(RV.busca)}" placeholder="${t('Nome ou e-mail')}" style="flex:1;max-width:420px"><button class="btn">${t('Buscar')}</button>${RV.busca ? `<button type="button" class="btn ghost" data-act="usulimpa">${t('Ver professores')}</button>` : ''}</form>
    ${!RV.usu ? `<p class="mut">${t('Carregando…')}</p>` : RV.usu.length ? `<table class="stack"><thead><tr><th>${t('Nome')}</th><th>${t('E-mail')}</th><th>${t('Perfil')}</th><th class="num">${t('Publicadas')}</th><th></th></tr></thead><tbody>${RV.usu.map(u => `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td>${t(u.perfil === 'professor' ? 'Professor' : u.perfil === 'admin' ? 'Administrador' : 'Aluno')}</td><td class="num">${u.publicadas}</td><td style="text-align:right">${u.perfil === 'admin' ? '' : u.perfil === 'professor' ? `<button type="button" class="btn sm" data-act="usuperfil" data-id="${u.id}" data-p="aluno">${t('Remover professor')}</button>` : `<button type="button" class="btn sm pri" data-act="usuperfil" data-id="${u.id}" data-p="professor">${t('Tornar professor')}</button>`}</td></tr>`).join('')}</tbody></table>`
      : `<p class="mut">${RV.busca ? t('Ninguém encontrado.') : t('Nenhum professor ainda. Busque pelo nome ou e-mail.')}</p>`}</section>`;
  const pend = RV.total;
  const aba = (id, nome) => `<button type="button" role="tab" data-act="admaba" data-v="${id}" aria-selected="${RV.aba === id}">${nome}</button>`;
  main.innerHTML = `<div class="head"><div><h1>${t('Administração')}</h1><p>${t('Alunos, uso e conteúdo da plataforma.')}</p></div><button type="button" class="btn sm" data-act="admrecarrega">${t('Atualizar')}</button></div>
  <div class="abas" role="tablist">${aba('geral', t('Geral'))}${aba('revisao', `${t('Revisão das questões')}${pend ? ` <span class="badge">${pend}</span>` : ''}`)}</div>
  ${RV.aba === 'revisao' ? revisao : `
  ${R && R.erro ? `<div class="empty">${esc(R.erro)}</div>` : R ? `<div class="kpis sec"><a class="kpi link" href="#alunos" title="${t('Ver e manter os usuários')}"><b>${R.alunos.alunos ?? '—'}</b><span>${t('usuários cadastrados ›')}</span></a>${k(R.alunos.ativos7d, 'ativos em 7 dias')}${k(R.alunos.novos7d, 'novos em 7 dias')}${k(R.alunos.assinantes, 'assinantes')}${k(R.respostas.hoje, 'respostas hoje')}${k(R.respostas.respostas, 'respostas no total')}</div>
  <div class="kpis" style="margin-top:12px">${k(R.conteudo.questoes, 'questões')}${k(R.conteudo.decks, 'baralhos')}${k(R.conteudo.cards, 'flashcards')}${k(R.conteudo.resumos, 'resumos')}${k(R.conteudo.pilulas, 'pílulas')}</div>
  ${cardOnline()}
  <section class="sec card"><h2>${t('Questões mais difíceis')}</h2><p class="small" style="margin:4px 0 10px">${t('Primeira tentativa, com 5 ou mais respostas. Acerto muito baixo pode indicar gabarito errado.')}</p>${R.dificeis.length ? `<table class="stack"><thead><tr><th>${t('Questão')}</th><th>${t('Assunto')}</th><th>${t('Respostas')}</th><th>${t('Acerto')}</th></tr></thead><tbody>${R.dificeis.map(d => `<tr><td>${esc(d.id)}</td><td>${esc(d.assunto)}</td><td class="num">${d.n}</td><td class="num">${d.acerto}%</td></tr>`).join('')}</tbody></table>` : `<p class="mut">${t('Ainda sem respostas suficientes.')}</p>`}</section>` : `<p class="mut">${t('Carregando…')}</p>`}
  ${professores}
  <div class="grid g2 sec">
    <form class="card grid" style="gap:12px;align-content:start" data-form="imp"><h2>${t('Importar conteúdo')}</h2><p class="small">${t('Vale para todos os alunos. Reimportar o mesmo id atualiza o item; pílulas enviadas substituem as atuais.')}</p><label class="f">${t('Arquivo .json')}<input type="file" accept=".json,application/json" data-chg="impfile"></label><label class="f">${t('Ou cole o JSON')}<textarea name="j" id="impj" style="min-height:160px;font-family:ui-monospace,monospace;font-size:13px"></textarea></label><button class="btn pri" ${I.importando ? 'disabled' : ''}>${I.importando ? t('Importando…') : t('Importar')}</button>${I.msg ? `<p role="status" style="white-space:pre-wrap">${esc(I.msg)}</p>` : ''}</form>
    <div class="card"><div class="row"><h2>${t('Formato')}</h2><span class="sp"></span><button type="button" class="btn sm" data-act="copiarex">${t('Copiar exemplo')}</button></div>
      <p class="small" style="margin:6px 0 10px">${t('Disciplinas atuais: {lista}. "correta" começa em 0 (A = 0). Disciplina nova precisa vir em "disciplinas".', { lista: DISC.map(d => `<b>${esc(d.id)}</b> ${esc(d.nome)}`).join(', ') })}</p><pre>${esc(EXEMPLO)}</pre></div>
  </div>`}`;
};

/* ---------- entrar / cadastro ---------- */
const auth = $('#auth');
function telaAuth(modoA, msg = null, tokenReset = '') {
  if (modoA === 'cadastro') { telaAuth('entrar'); abrirCadastro(); return; }
  document.body.classList.add('deslogado'); authModo = modoA; authToken = tokenReset;
  const titulo = t({ entrar: 'Login', esqueci: 'Esqueci a senha', redefinir: 'Nova senha' }[modoA]);
  const campos = {
    entrar: campoLg(t('E-mail'), 'mail', 'type="email" name="email" required autocomplete="email" placeholder="' + t('seu@email.com') + '"') + campoLg(t('Senha'), 'lock', 'type="password" name="senha" required autocomplete="current-password" placeholder="••••••••"', true),
    esqueci: campoLg(t('E-mail'), 'mail', 'type="email" name="email" required autocomplete="email" placeholder="' + t('seu@email.com') + '"'),
    redefinir: campoLg(t('Nova senha (mínimo 6)'), 'lock', 'type="password" name="senha" required minlength="6" autocomplete="new-password" placeholder="••••••••"', true) + `<input type="hidden" name="token" value="${esc(tokenReset)}">`
  }[modoA];
  const botao = t({ entrar: 'Entrar', esqueci: 'Enviar link', redefinir: 'Salvar nova senha' }[modoA]);
  const sub = {
    entrar: t('Entre com o e-mail e a senha da sua conta ODONTOmemory.'),
    esqueci: t('Informe o e-mail da conta para receber o link de nova senha.'),
    redefinir: t('Escolha a nova senha da sua conta.')
  }[modoA];
  const escuro = (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  const lembrado = lerEmailLembrado();
  const marca = `<div class="lg-marca"><span class="lg-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3C4.5 3 3 5 3 8c0 3 1.5 5 2 8 .4 2.5 1 5 2.5 5 1.6 0 1.6-5 4.5-5s2.9 5 4.5 5c1.5 0 2.1-2.5 2.5-5 .5-3 2-5 2-8 0-3-1.5-5-4-5-2 0-3 1-5 1S9 3 7 3z"/></svg></span><span class="marca"><b>ODONTO</b>memory</span></div>`;
  auth.innerHTML = `<div class="lg-esq">
      <div class="lg-fundo" aria-hidden="true"><svg viewBox="0 0 380 470">
        <!-- Estudo e memória: pilha de flashcards; odontologia: o dente; brilhos = lembrar/aprender -->
        <g opacity=".45"><rect x="40" y="250" width="230" height="150" rx="18" transform="rotate(-14 155 325)"/></g>
        <g opacity=".6"><rect x="70" y="262" width="230" height="150" rx="18" transform="rotate(-5 185 337)"/></g>
        <g opacity=".75"><rect x="100" y="272" width="230" height="150" rx="18" transform="rotate(5 215 347)"/>
          <rect x="128" y="312" width="120" height="12" rx="6" fill="var(--bg)" opacity=".7" transform="rotate(5 215 347)"/><rect x="128" y="336" width="170" height="10" rx="5" fill="var(--bg)" opacity=".5" transform="rotate(5 215 347)"/><rect x="128" y="356" width="140" height="10" rx="5" fill="var(--bg)" opacity=".5" transform="rotate(5 215 347)"/></g>
        <path transform="translate(72 18) scale(11)" d="M7 3C4.5 3 3 5 3 8c0 3 1.5 5 2 8 .4 2.5 1 5 2.5 5 1.6 0 1.6-5 4.5-5s2.9 5 4.5 5c1.5 0 2.1-2.5 2.5-5 .5-3 2-5 2-8 0-3-1.5-5-4-5-2 0-3 1-5 1S9 3 7 3z" opacity=".95"/>
        <path transform="translate(300 40) scale(2.6)" d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" opacity=".8"/>
        <path transform="translate(30 150) scale(1.6)" d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" opacity=".6"/>
        <path transform="translate(320 200) scale(1.2)" d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" opacity=".5"/>
      </svg><i class="b1"></i><i class="b2"></i></div>
      ${marca}
      <div class="lg-chamada"><h1>${t('Estudos de')}<br><span>${t('Odontologia')}</span></h1><p>${t('Questões comentadas, flashcards, simulados, resumos e a Cúspide, tutora com IA.')}</p></div>
    </div>
    <div class="lg-dir">
      <button type="button" class="lg-tema" data-act="lgtema" title="${escuro ? t('Ativar modo claro') : t('Ativar modo escuro')}" aria-label="${escuro ? t('Ativar modo claro') : t('Ativar modo escuro')}">${ic(escuro ? 'sun' : 'moon')}</button>${seletorIdioma('lg-langs')}
      <div class="lg-caixa">
        <div class="lg-marca-cel">${marca}</div>
        <h2>${titulo}</h2><p class="lg-sub">${sub}</p>
        <form class="lg-form" data-form="auth" data-modo="${modoA}">${campos}
          ${modoA === 'entrar' ? `<div class="lg-lembrar"><label class="tgl lg-tgl" title="${t('Já traz o e-mail preenchido no próximo acesso')}"><input type="checkbox" role="switch" name="lembrar" ${lembrado ? 'checked' : ''}>${t('Lembrar neste dispositivo')}</label>${lembrado ? `<button type="button" class="lg-link" data-act="lglimpa" title="${t('Apaga o e-mail guardado neste navegador')}">${t('Limpar')}</button>` : ''}</div><div class="lg-conf" id="lgconf" hidden><span>${t('Apagar o e-mail guardado neste navegador?')}</span><button type="button" class="btn sm" style="color:var(--err)" data-act="lglimpaok">${t('Limpar')}</button><button type="button" class="btn sm" data-act="lglimpano">${t('Cancelar')}</button></div>` : ''}
          <button class="lg-btn"><span>${botao}</span>${ic('arrow')}</button>
        </form>
        <div class="lg-links">${modoA === 'entrar' ? `<button type="button" class="lg-link" data-act="auth" data-m="cadastro">${t('Criar conta grátis')}</button><button type="button" class="lg-link" data-act="auth" data-m="esqueci">${t('Esqueci a senha')}</button>` : `<button type="button" class="lg-link" data-act="auth" data-m="entrar">${t('← Voltar para o login')}</button>`}</div>
        <div class="lg-rodape"><span>${t('versão {v} · © {ano}', { v: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '', ano: new Date().getFullYear() })}</span></div>
      </div>
    </div>`;
  auth.hidden = false;
  if (modoA === 'entrar' && lembrado) $('input[name=email]', auth).value = lembrado;
  // Foco no primeiro campo vazio (com e-mail lembrado, já vai para a senha)
  const f = $$('input:not([type=hidden]):not([type=checkbox])', auth).find(i => !i.value); if (f) f.focus();
  if (msg) modalAviso(msg);
}
/* Criar conta: janela sobre o login, para ficar claro que é um cadastro novo; fecha no X, Esc ou "Já tenho conta" */
function abrirCadastro() {
  const d = document.createElement('dialog');
  d.className = 'modal-cad';
  d.innerHTML = `<button type="button" class="mcad-x" data-act="cadfecha" title="${t('Fechar')}" aria-label="${t('Fechar')}">${ic('x')}</button>
    <h2>${t('Criar conta grátis')}</h2><p class="lg-sub">${t('Crie sua conta e comece com 14 dias de acesso completo.')}</p>
    <form class="lg-form" data-form="auth" data-modo="cadastro">${campoLg(t('Nome'), 'user', 'type="text" name="nome" required maxlength="120" autocomplete="name" placeholder="' + t('seu nome') + '"') + campoLg(t('E-mail'), 'mail', 'type="email" name="email" required autocomplete="email" placeholder="' + t('seu@email.com') + '"') + campoLg(t('Senha (mínimo 6)'), 'lock', 'type="password" name="senha" required minlength="6" autocomplete="new-password" placeholder="••••••••"', true)
      + `<div class="lg-campo"><span class="lg-rot">${t('Objetivo')}</span><select name="objetivo" aria-label="${t('Objetivo')}"><option value="">${t('Escolha')}</option>${OBJETIVOS.map(o => `<option value="${o}">${t(o)}</option>`).join('')}</select></div>`}
      <p class="small"><a href="https://www.odontomemory.com.br/privacidade.html" target="_blank" rel="noopener">${t('Como usamos os seus dados')}</a></p>
      <button class="lg-btn"><span>${t('Criar conta')}</span>${ic('arrow')}</button></form>
    <div class="lg-links"><button type="button" class="lg-link" data-act="cadfecha">${t('Já tenho conta: entrar')}</button></div>`;
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d); d.showModal();
  $('input[name=nome]', d).focus();
}
/* Mensagem da tela de login em janela (só fecha no OK/Esc): { titulo, texto, tipo: ok | alerta | erro }; ao fechar, volta o foco ao formulário */
function modalAviso({ titulo, texto, tipo = 'ok' }) {
  const volta = document.activeElement, d = document.createElement('dialog');
  d.className = 'modal-aviso ' + tipo;
  d.innerHTML = `<span class="mav-ico">${ic(tipo === 'ok' ? 'chk' : tipo === 'erro' ? 'x' : 'alerta')}</span><h2>${esc(titulo)}</h2><p>${esc(texto)}</p><form method="dialog"><button class="lg-btn" autofocus><span>OK</span></button></form>`;
  d.addEventListener('close', () => { d.remove(); if (volta && volta.isConnected) volta.focus(); });
  document.body.appendChild(d); d.showModal();
  setTimeout(() => { if (d.open) d.close(); }, 15000); // fecha sozinha em 15 s
}
// Campo do login: rótulo em cima, ícone à esquerda e (na senha) o olho para mostrar
const campoLg = (rot, icone, attrs, senha) => `<div class="lg-campo"><span class="lg-rot">${rot}</span><div class="lg-in">${ic(icone)}<input ${attrs} aria-label="${rot}" onfocus="this.select()">${senha ? `<button type="button" class="lg-olho" data-act="lgolho" tabindex="-1" title="${t('Mostrar a senha')}" aria-label="${t('Mostrar a senha')}">${ic('eye')}</button>` : ''}</div></div>`;
const EMAIL_KEY = 'esmalte-email';
function lerEmailLembrado() { try { return localStorage.getItem(EMAIL_KEY) || ''; } catch (e) { return ''; } }
async function enviarAuth(f) {
  const modoA = f.dataset.modo, fd = Object.fromEntries(new FormData(f)), bt = $('.lg-btn', f);
  const lembrar = fd.lembrar === 'on'; delete fd.lembrar;
  bt.disabled = true; bt.classList.add('busy');
  try {
    if (modoA === 'entrar') {
      const r = await api('/login', { method: 'POST', body: fd });
      token = r.token; try { localStorage.setItem(TOKEN_KEY, token); } catch (e) { /* ignora */ }
      // Só guarda o e-mail (nunca a senha) depois de um login válido
      try { lembrar ? localStorage.setItem(EMAIL_KEY, fd.email.trim()) : localStorage.removeItem(EMAIL_KEY); } catch (e) { /* ignora */ }
      await entrarNoApp(r.aluno);
    } else if (modoA === 'cadastro') {
      const url = new URLSearchParams(location.search); // utm_* do anúncio, repassados pela homepage
      const r = await api('/cadastro', { method: 'POST', body: { ...fd, utm_campaign: url.get('utm_campaign') || undefined, utm_content: url.get('utm_content') || undefined } });
      window.medir?.('CompleteRegistration');
      f.closest('dialog').close();
      if (r.confirmar) telaAuth('entrar', { titulo: t('Conta criada'), texto: t('Enviamos um link de confirmação para {email}. Abra o e-mail, clique no link e depois entre com seu e-mail e senha.', { email: fd.email }) });
      else { const l = await api('/login', { method: 'POST', body: { email: fd.email, senha: fd.senha } }); token = l.token; try { localStorage.setItem(TOKEN_KEY, token); } catch (e) { /* ignora */ } await entrarNoApp(l.aluno); }
    } else if (modoA === 'esqueci') {
      await api('/esqueci', { method: 'POST', body: fd });
      telaAuth('entrar', { titulo: t('Link enviado'), texto: t('Se o e-mail estiver cadastrado, o link para criar uma nova senha chega em instantes. Ele vale por 2 horas.') });
    } else if (modoA === 'redefinir') {
      await api('/redefinir', { method: 'POST', body: fd });
      location.hash = '';
      telaAuth('entrar', { titulo: t('Senha alterada'), texto: t('Entre com o seu e-mail e a nova senha.') });
    }
  } catch (e) {
    modalAviso({ titulo: t('Não foi possível continuar'), texto: e.message || t('Não foi possível conectar ao servidor.'), tipo: 'erro' }); bt.disabled = false; bt.classList.remove('busy');
  }
}

/** Depois do login (ou com sessão salva): carrega conteúdo e progresso e abre o app */
async function entrarNoApp(a) {
  aluno = a;
  auth.innerHTML = `<p class="mut" style="grid-column:1/-1;place-self:center">${t('Carregando seu material…')}</p>`;
  const [cont, me] = await Promise.all([api('/conteudo'), api('/me')]);
  C = cont; DISC = C.disciplinas; aluno = me.aluno; acesso = me.acesso || acesso; iaOn = !!me.ia && acesso.liberado; ui = novoUi();
  await carregarEstado();
  document.body.classList.remove('deslogado');
  auth.hidden = true; auth.innerHTML = '';
  const h = location.hash.slice(1);
  if (h.startsWith('entrar') || h.startsWith('redefinir')) location.hash = 'inicio';
  rota();
}

/* ---------- ações ---------- */
const sesQ = () => ui.q.ses;
const ACT = {
  tema: b => { const v = b.dataset.v; if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme; try { v ? localStorage.setItem('tema', v) : localStorage.removeItem('tema'); } catch {} render(); },
  mais: () => { const s = $('#sheet'); s.innerHTML = `<div class="in">${navItens().filter(n => !TABS.includes(n[0])).map(([id, nome, i]) => `<a href="#${id}">${ic(i)}${t(nome)}</a>`).join('')}<button type="button" class="sair" data-act="sair">${ic('out')}${t('Sair')}</button></div>`; s.hidden = false; },
  novas: () => { ui.q.f = { disc: '', nivel: '', dif: '', status: 'novas', busca: '' }; const l = filtra(ui.q.f); if (l.length) iniciaQ(l.map(q => q.id)); else { ui.q.f.status = ''; location.hash = 'questoes'; toast(t('Você já respondeu todas as questões. Refaça as erradas!')); } },
  revisar: () => { const d = dueCards(); if (d.length) iniciaFc(shuffle(d), 'srs'); else location.hash = 'flashcards'; },
  treinar: b => { const d = b.dataset.d; const l = QS().filter(q => q.disc === d); const ord = l.filter(q => !st.resp[q.id]).concat(l.filter(q => st.resp[q.id] && !st.resp[q.id].ok), l.filter(q => st.resp[q.id] && st.resp[q.id].ok)); ui.q.f = { disc: d, nivel: '', dif: '', status: '', busca: '' }; iniciaQ(ord.map(q => q.id)); },
  pil: b => { pilIni = +b.dataset.i; },
  abrirq: b => { const l = filtra(ui.q.f).map(q => q.id); iniciaQ(l, Math.max(0, l.indexOf(b.dataset.id))); },
  verresp: () => { ui.q.f = { disc: '', nivel: '', dif: '', status: 'respondidas', busca: '' }; ui.q.pagina = 1; ui.q.ses = null; location.hash = 'questoes'; },
  qpag: b => { ui.q.pagina += Number(b.dataset.d); listaQ(); $('#qcount').scrollIntoView({ block: 'center' }); },
  qgo: () => iniciaQ(filtra(ui.q.f).map(q => q.id)),
  qrand: () => iniciaQ(shuffle(filtra(ui.q.f).map(q => q.id))),
  vercad: b => { ui.q.f = { disc: '', nivel: '', dif: '', status: 'cad:' + b.dataset.n, busca: '' }; render(); },
  sairq: () => { ui.q.ses = null; render(); },
  resp: b => responder(+b.dataset.i),
  prox: () => { const s = sesQ(); if (s && s.i < s.ids.length - 1) { s.i++; ui.q.menu = false; render(); scrollTo(0, 0); } },
  ant: () => { const s = sesQ(); if (s && s.i > 0) { s.i--; ui.q.menu = false; render(); scrollTo(0, 0); } },
  fimq: () => { ui.q.ses.fim = true; render(); scrollTo(0, 0); },
  refazer: () => iniciaQ(ui.q.ses.err.slice()),
  qmenu: () => { ui.q.menu = !ui.q.menu; render(); },
  iaq: b => { const q = qById(sesQ().ids[sesQ().i]); if (b.dataset.m === 'similar') return iaSimilar(q); ui.ia.ctx = ctxQuestao(q); ui.ia.discCtx = q.disc; ui.ia.msgs = []; iaEnvia(b.dataset.m === 'passo' ? t('Explique passo a passo o raciocínio para chegar ao gabarito desta questão.') : t('Explique por que cada alternativa incorreta desta questão está errada.')); },
  simd: b => { const c = ui.sim.cfg, d = b.dataset.d; c.discs = c.discs.includes(d) ? c.discs.filter(x => x !== d) : c.discs.concat(d); render(); },
  simn: b => { ui.sim.cfg.n = +b.dataset.n; render(); },
  simgo: () => { const c = ui.sim.cfg; const l = shuffle(QS().filter(q => !c.discs.length || c.discs.includes(q.disc))).slice(0, c.n); if (!l.length) return; ui.sim.run = { ids: l.map(q => q.id), ans: {}, i: 0, ini: Date.now(), fim: c.tempo ? Date.now() + l.length * 120000 : null }; ui.sim.res = null; render(); scrollTo(0, 0); },
  simresp: b => { const R = ui.sim.run; const id = R.ids[R.i]; R.ans[id] = +b.dataset.i; render(); },
  simir: b => { ui.sim.run.i = +b.dataset.i; render(); },
  simprox: () => { const R = ui.sim.run; if (R.i < R.ids.length - 1) { R.i++; render(); scrollTo(0, 0); } },
  simant: () => { const R = ui.sim.run; if (R.i > 0) { R.i--; render(); scrollTo(0, 0); } },
  simfim: () => { ui.sim.conf = true; render(); scrollTo(0, 0); },
  simvolta: () => { ui.sim.conf = false; render(); },
  simok: () => simFinaliza(),
  simnovo: () => { ui.sim.res = null; render(); },
  simerr: () => { const r = ui.sim.res; iniciaQ(r.ids.filter(id => r.ans[id] !== qById(id).correta)); },
  estudar: b => { const d = DECKS().find(x => x.id === b.dataset.id); const cs = cardsOf(d); iniciaFc(shuffle(cs.filter(isDue)).concat(cs.filter(c => !st.srs[c.id]).slice(0, 15)), 'srs'); },
  rapida: b => { const d = DECKS().find(x => x.id === b.dataset.id); iniciaFc(shuffle(cardsOf(d)), 'rapida'); },
  mostrar: () => { if (ui.fc.ses) { ui.fc.ses.vista = true; render(); } },
  nota: b => nota(+b.dataset.g),
  fcsair: () => { ui.fc.ses = null; ui.fc.edit = null; ui.fc.conf = false; render(); },
  novodeck: () => { ui.fc.edit = 'novo'; render(); },
  editdeck: b => { ui.fc.edit = b.dataset.id; render(); },
  delcard: b => { const d = st.meus.find(m => m.id === ui.fc.edit); d.cards = d.cards.filter(c => c[2] !== b.dataset.id); delete st.srs[d.id + '#' + b.dataset.id]; save(); render(); },
  deldeck: () => { ui.fc.conf = true; render(); },
  deldeckno: () => { ui.fc.conf = false; render(); },
  deldeckok: () => { st.meus = st.meus.filter(m => m.id !== ui.fc.edit); ui.fc.edit = null; ui.fc.conf = false; save(); render(); },
  abrires: b => { ui.res.open = b.dataset.id; render(); scrollTo(0, 0); },
  fechares: () => { ui.res.open = null; render(); },
  lido: () => { const id = ui.res.open; st.lidos = st.lidos.includes(id) ? st.lidos.filter(x => x !== id) : st.lidos.concat(id); save(); render(); },
  resq: () => { const r = RES().find(x => x.id === ui.res.open); iniciaQ(r.questoes.filter(qById)); },
  iares: () => { const r = RES().find(x => x.id === ui.res.open); ui.ia.ctx = t('Resumo "{titulo}":', { titulo: r.titulo }) + ' ' + (r.intro || '') + ' ' + (r.secoes || []).map(s => s.t + ': ' + (s.lista || []).join('; ') + (s.tabela ? s.tabela.linhas.map(l => l.join(' | ')).join('; ') : '') + (s.p || '')).join(' / '); ui.ia.msgs = []; location.hash = 'assistente'; },
  pilant: () => pilMove(-1), pilprox: () => pilMove(1),
  crdia: b => { const c = ui.cr.cfg, w = +b.dataset.w; c.dias = c.dias.includes(w) ? c.dias.filter(x => x !== w) : c.dias.concat(w); render(); },
  crprio: b => { const c = ui.cr.cfg, d = b.dataset.d; c.prio = c.prio.includes(d) ? c.prio.filter(x => x !== d) : c.prio.concat(d); render(); },
  crcancel: () => { ui.cr.edit = false; ui.cr.cfg = null; render(); },
  credit: () => { ui.cr.edit = true; ui.cr.cfg = null; render(); },
  crsem: b => { const d = +b.dataset.d; ui.cr.sem = d === 0 ? 0 : ui.cr.sem + d; render(); },
  crdel: () => { ui.cr.conf = true; render(); }, crdelno: () => { ui.cr.conf = false; render(); },
  crdelok: () => { st.plano = null; ui.cr.conf = false; save(); render(); },
  fazer: b => {
    const dia = st.plano.dias.find(x => x.d === b.dataset.dia), tk = dia.t.find(x => x.i === b.dataset.t);
    if (tk.k === 'q') { const l = QS().filter(q => q.disc === tk.d); const ord = l.filter(q => !st.resp[q.id]).concat(l.filter(q => st.resp[q.id] && !st.resp[q.id].ok), l.filter(q => st.resp[q.id] && st.resp[q.id].ok)).slice(0, tk.n); iniciaQ(ord.map(q => q.id)); }
    else if (tk.k === 'res') { ui.res.open = tk.r; location.hash = 'resumos'; }
    else if (tk.k === 'sim') { ui.sim.cfg = { discs: [], n: 20, tempo: true }; ui.sim.run = null; ui.sim.res = null; location.hash = 'simulados'; }
    else { const d = dueCards(); if (d.length) iniciaFc(shuffle(d), 'srs'); else { location.hash = 'flashcards'; toast(t('Nenhum card vencido hoje. Estude um baralho novo.')); } }
  },
  iasug: b => iaEnvia(b.textContent),
  iarel: b => { const ids = (ui.ia.msgs[+b.dataset.m]?.rel || []).filter(qById); if (ids.length) iniciaQ(ids, +b.dataset.i); },
  ianova: () => { ui.ia = { msgs: [], busy: false, ctx: null, discCtx: '' }; render(); },
  gqresp: b => { const m = ui.ia.msgs[+b.dataset.m]; if (m && m.ans === null) { m.ans = +b.dataset.i; render(); } },
  gqsalva: b => { const m = ui.ia.msgs[+b.dataset.m]; if (!m || m.salva) return; st.imp.questoes.push({ id: 'ia-' + Date.now().toString(36), disc: ui.ia.discCtx || 'outros', assunto: t('Gerada pela IA'), nivel: 'IA', dif: 2, enunciado: m.gq.enunciado, alts: m.gq.alternativas, correta: m.gq.correta, coment: [], explicacao: m.gq.explicacao }); m.salva = true; save(); render(); toast(t('Questão salva no banco (nível "IA").')); },
  copiarex: async () => { try { await navigator.clipboard.writeText(EXEMPLO); toast(t('Exemplo copiado.')); } catch (e) { toast(t('Não foi possível copiar; selecione o texto manualmente.')); } },
  copiarprog: async () => { try { await navigator.clipboard.writeText(JSON.stringify(st)); toast(t('Progresso copiado.')); } catch (e) { toast(t('Não foi possível copiar.')); } },
  sair: () => { $('#sheet').hidden = true; push(); sair(); },
  auth: b => telaAuth(b.dataset.m),
  cadfecha: b => b.closest('dialog').close(),
  lgolho: b => { const i = b.previousElementSibling, ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; b.innerHTML = ic(ver ? 'eyeoff' : 'eye'); b.title = ver ? t('Esconder a senha') : t('Mostrar a senha'); b.setAttribute('aria-label', b.title); },
  lgtema: () => { const v = (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = v; try { localStorage.setItem('tema', v); } catch (e) { /* ignora */ } const b = $('.lg-tema'); b.innerHTML = ic(v === 'dark' ? 'sun' : 'moon'); b.title = v === 'dark' ? t('Ativar modo claro') : t('Ativar modo escuro'); b.setAttribute('aria-label', b.title); },
  lglimpa: () => { $('#lgconf').hidden = false; },
  lglimpano: () => { $('#lgconf').hidden = true; },
  lglimpaok: () => { try { localStorage.removeItem(EMAIL_KEY); } catch (e) { /* ignora */ } telaAuth('entrar'); },
  admaba: b => { ui.rev.aba = b.dataset.v; render(); },
  admrecarrega: () => { ui.imp.resumo = null; ui.rev.lista = null; ui.rev.online = null; render(); },
  assatualiza: () => { ui.ass.dados = null; render(); },
  asscancela: () => { ui.ass.conf = true; render(); },
  asscancelano: () => { ui.ass.conf = false; render(); },
  asscancelaok: () => {
    api('/assinatura/cancelar', { method: 'POST' }).then(() => { toast(t('Assinatura cancelada. O acesso continua até o fim do período pago.')); })
      .catch(e => toast(e.message)).finally(() => { ui.ass.conf = false; ui.ass.dados = null; render(); });
  },
  assina: b => {
    const S = ui.ass, cpfEl = $('#asscpf'), cpf = cpfEl ? cpfEl.value.replace(/\D/g, '') : '';
    if (cpfEl && cpf.length !== 11) { toast(t('Informe o CPF.')); cpfEl.focus(); return; }
    // abre a aba já no clique (o navegador bloqueia janela aberta depois do await) e manda a fatura para ela
    const aba = window.open('', '_blank'), plano = S.dados.planos.find(p => p.id === b.dataset.p);
    S.enviando = b.dataset.p; render();
    api('/assinatura', { method: 'POST', body: { plano: b.dataset.p, cpf } })
      .then(r => { window.medir?.('InitiateCheckout', { value: plano.valor, currency: 'BRL', content_name: plano.id }); if (r.fatura_url && aba) aba.location = r.fatura_url; else if (aba) aba.close(); toast(t('Cobrança gerada. Pague a fatura para liberar o acesso.')); })
      .catch(e => { if (aba) aba.close(); toast(e.message); })
      .finally(() => { S.enviando = ''; S.dados = null; render(); });
  },
  autnova: () => { ui.aut.edit = { status: 'rascunho', disc: (DISC[0] || {}).id, assunto: '', nivel: 'Graduação', dif: 2, enunciado: '', alts: [], correta: -1, coment: [], explicacao: '' }; render(); scrollTo(0, 0); },
  autabre: b => { const q = (ui.aut.lista || []).find(x => x.id === b.dataset.id); if (q) { ui.aut.edit = { ...q }; render(); scrollTo(0, 0); } },
  autvolta: () => { ui.aut.edit = null; render(); },
  autfiltro: b => { ui.aut.filtro = b.dataset.v; render(); },
  // a confirmação troca só o trecho do botão, para não perder o que foi digitado no formulário
  autexc: () => { $('#autexc').innerHTML = `<span class="confirm" style="display:inline-flex;padding:6px 10px"><span>${t('Excluir esta questão?')}</span><button type="button" class="btn sm" style="color:var(--err)" data-act="autexcok">${t('Excluir')}</button><button type="button" class="btn sm" data-act="autexcno">${t('Cancelar')}</button></span>`; },
  autexcno: () => { $('#autexc').innerHTML = `<button type="button" class="btn ghost" style="color:var(--err)" data-act="autexc">${t('Excluir')}</button>`; },
  autexcok: () => {
    api('/prof/questoes/' + encodeURIComponent(ui.aut.edit.id), { method: 'DELETE' })
      .then(() => { ui.aut.edit = null; ui.aut.lista = null; toast(t('Questão excluída.')); render(); })
      .catch(e => toast(e.message));
  },
  revaprova: b => {
    b.disabled = true;
    api('/admin/revisao/' + encodeURIComponent(b.dataset.id), { method: 'POST', body: { acao: 'aprovar' } })
      .then(async () => { toast(t('Questão publicada.')); ui.rev.lista = null; ui.imp.resumo = null; C = await api('/conteudo'); DISC = C.disciplinas; render(); })
      .catch(e => { b.disabled = false; toast(e.message); });
  },
  revrecusa: b => { ui.rev.recusa = b.dataset.id; render(); const t = $('[data-form=revrecusa] textarea'); if (t) t.focus(); },
  revcancela: () => { ui.rev.recusa = ''; render(); },
  usulimpa: () => { ui.rev.busca = ''; ui.rev.lista = null; render(); },
  usuperfil: b => {
    b.disabled = true;
    api('/admin/usuarios/' + b.dataset.id, { method: 'PATCH', body: { perfil: b.dataset.p } })
      .then(() => { toast(b.dataset.p === 'professor' ? t('Agora é professor parceiro.') : t('Voltou a ser aluno.')); ui.rev.lista = null; render(); })
      .catch(e => { b.disabled = false; toast(e.message); });
  },
  zerar: () => { ui.imp.conf = 'zerar'; render(); },
  zerarok: () => { const imp = st.imp, meus = st.meus; st = VAZIO(); st.imp = imp; st.meus = meus; ui.imp.conf = ''; ui.imp.msg = ''; save(); render(); toast(t('Progresso apagado. Seus baralhos e questões salvas foram mantidos.')); },
  cancconf: () => { ui.imp.conf = ''; render(); },
  // Troca o idioma: redesenha o login (deslogado) ou recarrega o conteúdo de estudo do servidor (já traduzido pelo X-Idioma) e a tela
  idioma: async b => {
    setIdioma(b.dataset.i); aplicaIdioma();
    if (!aluno) { $$('dialog').forEach(d => d.close()); telaAuth(authModo, null, authToken); return; }
    try { C = await api('/conteudo'); DISC = C.disciplinas; } catch (e) { /* mantém o conteúdo atual */ }
    render();
  }
};

/* ---------- alunos (administração: lista e manutenção) ---------- */
ICON.trash = '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>';
const ACESSO_A = { livre: ['Livre', 'new'], equipe: ['Equipe', 'new'], assinatura: ['Assinante', 'ok'], teste: ['Teste grátis', 'warn'], amostra: ['Gratuita', 'err'] }; // nomes em pt: exibir com t()
const PERFIL_A = { aluno: 'Aluno', professor: 'Professor', admin: 'Administrador' };
const dataHoraBr = s => s ? `${dataBr(s)} ${s.slice(11, 16)}` : '';
const cpfFmt = d => String(d || '').replace(/\D/g, '').slice(0, 11).replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
function carregaAlu() {
  const U = ui.alu; U.carregando = true;
  api(`/admin/alunos?busca=${encodeURIComponent(U.busca)}&situacao=${U.sit}&perfil=${U.perfil}&por=${U.por}&pagina=${U.pagina}`)
    .then(r => { U.dados = r; }).catch(e => { U.dados = U.dados || { total: 0, alunos: [] }; toast(e.message); })
    .finally(() => { U.carregando = false; if (cur === 'alunos') render(); });
}
const recarregaAlu = () => { ui.alu.dados = null; ui.imp.resumo = null; carregaAlu(); };
V.alunos = () => {
  if (!aluno.admin) { location.hash = 'inicio'; return; }
  const U = ui.alu;
  if (U.edit) return formAluno();
  if (!U.dados && !U.carregando) carregaAlu();
  const D = U.dados, eu = String(aluno.id);
  const op = (v, rot, a) => `<option value="${v}" ${a == v ? 'selected' : ''}>${rot}</option>`;
  const conf = U.conf && D && D.alunos.find(a => a.id === U.conf);
  const linhas = !D ? '' : D.alunos.map(a => {
    const podeExc = a.perfil !== 'admin' && a.id !== eu;
    return `<tr class="${a.id === U.sel ? 'sel' : ''}" data-act="alusel" data-id="${a.id}">
      <td>${esc(a.nome)}</td><td>${esc(a.email)}</td><td>${t(PERFIL_A[a.perfil])}</td>
      <td><span class="st ${ACESSO_A[a.acesso][1]}">${t(ACESSO_A[a.acesso][0])}</span>${a.acesso === 'assinatura' ? ` <span class="small">${t('até {data}', { data: dataBr(a.pago_ate) })}</span>` : ''}</td>
      <td class="c">${dataBr(a.criado_em)}</td><td class="c">${dataHoraBr(a.ultimo_acesso)}</td>
      <td class="c"><span class="st ${a.ativo ? 'ok' : 'new'}">${a.ativo ? t('Sim') : t('Não')}</span></td>
      <td class="c acoes"><button type="button" class="acao" data-act="aluedit" data-id="${a.id}" title="${t('Editar')}" aria-label="${t('Editar')}">${ic('pen')}</button>${podeExc
        ? `<button type="button" class="acao exc" data-act="aluexc" data-id="${a.id}" title="${t('Excluir')}" aria-label="${t('Excluir')}">${ic('trash')}</button>`
        : `<span class="acao vazio" title="${t('Excluir: não disponível nesta situação')}">${ic('trash')}</span>`}</td></tr>`;
  }).join('');
  const pags = D ? Math.max(1, Math.ceil(D.total / U.por)) : 1;
  main.innerHTML = `<div class="head"><div><h1>${t('Usuários')}</h1><p>${t('Cadastro de alunos, professores e administradores.')}</p></div><a class="btn sm" href="#admin">${ic('back')}${t('Administração')}</a></div>
  <form class="row alubar" data-form="alubusca"><input type="search" name="b" value="${esc(U.busca)}" placeholder="${t('Nome, e-mail ou CPF')}"><button class="btn">${t('Buscar')}</button>
    <select data-chg="alusit" aria-label="${t('Situação')}">${op('ativos', t('Ativos'), U.sit)}${op('inativos', t('Inativos'), U.sit)}${op('todos', t('Todos'), U.sit)}</select>
    <select data-chg="aluperfil" aria-label="${t('Perfil')}">${op('', t('Todos'), U.perfil)}${op('admin', t('Administrador'), U.perfil)}${op('aluno', t('Alunos'), U.perfil)}${op('professor', t('Professores'), U.perfil)}</select>
    <select data-chg="alupor" aria-label="${t('Por página')}">${[20, 50, 100].map(n => op(n, t('{n} por página', { n }), U.por)).join('')}</select>
    <span class="sp"></span><button type="button" class="btn pri" data-act="alunovo">${t('Novo')}</button></form>
  ${conf ? `<div class="confirm" style="margin-top:12px"><span>${t('Excluir <b>{nome}</b>? Quem já tem respostas, assinatura ou questões não é apagado, só desativado.', { nome: esc(conf.nome) })}</span><button type="button" class="btn sm" style="color:var(--err)" data-act="aluexcok">${t('Excluir')}</button><button type="button" class="btn sm" data-act="aluexcno">${t('Cancelar')}</button></div>` : ''}
  ${!D ? `<p class="mut" style="margin-top:14px">${t('Carregando…')}</p>` : !D.alunos.length ? `<div class="empty" style="margin-top:14px">${t('Nenhum usuário encontrado.')}</div>`
    : `<div class="grade-wrap"><table class="grade" style="${U.carregando ? 'opacity:.6' : ''}"><thead><tr><th>${t('Nome')}</th><th>${t('E-mail')}</th><th>${t('Perfil')}</th><th>${t('Acesso')}</th><th class="c">${t('Cadastro')}</th><th class="c">${t('Último acesso')}</th><th class="c">${t('Ativo')}</th><th class="c">${t('Ações')}</th></tr></thead><tbody>${linhas}</tbody></table></div>
    <div class="row" style="margin-top:10px"><span class="small">${t(D.total === 1 ? '{total} usuário · página {p} de {n}' : '{total} usuários · página {p} de {n}', { total: D.total, p: U.pagina, n: pags })}</span><span class="sp"></span>
      <button type="button" class="btn sm" data-act="alupag" data-d="-1" ${U.pagina <= 1 ? 'disabled' : ''}>${ic('back')}${t('Anterior')}</button><button type="button" class="btn sm" data-act="alupag" data-d="1" ${U.pagina >= pags ? 'disabled' : ''}>${t('Próxima')}${ic('next')}</button></div>`}`;
};
function formAluno() {
  const a = ui.alu.edit === 'novo' ? null : ui.alu.edit, adm = a && a.perfil === 'admin', eu = a && a.id === String(aluno.id);
  const tg = (n, rot, on, dis) => `<label class="tgl"><input type="checkbox" role="switch" name="${n}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}>${t(rot)}</label>${dis && on ? `<input type="hidden" name="${n}" value="on">` : ''}`;
  main.innerHTML = `<div class="head"><div><h1>${a ? t('Editar usuário') : t('Novo usuário')}</h1>${a ? `<p>${esc(a.nome)}</p>` : ''}</div><button type="button" class="btn sm" data-act="aluvolta">${ic('back')}${t('Voltar')}</button></div>
  <form class="card grid g2 aluform" data-form="alu" autocomplete="off">
    <label class="f">${t('Nome')}<input type="text" name="nome" required maxlength="120" value="${esc(a ? a.nome : '')}"></label>
    <label class="f">${t('E-mail')}<input type="email" name="email" required maxlength="180" value="${esc(a ? a.email : '')}"></label>
    <label class="f">CPF<input type="text" name="cpf" id="alucpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" value="${cpfFmt(a && a.cpf)}"></label>
    <label class="f">${t('Perfil')}<select name="perfil" ${adm ? 'disabled' : ''}>${adm ? `<option>${t('Administrador')}</option>` : ['aluno', 'professor'].map(p => `<option value="${p}" ${a && a.perfil === p ? 'selected' : ''}>${t(PERFIL_A[p])}</option>`).join('')}</select></label>
    <label class="f">${a ? t('Nova senha (em branco mantém a atual)') : t('Senha')}<input type="password" name="senha" minlength="6" autocomplete="new-password" ${a ? '' : 'required'}></label>
    <div class="row" style="gap:22px;align-self:end;min-height:44px">${tg('ativo', 'Ativo', a ? a.ativo : true, eu)}${tg('email_confirmado', 'E-mail confirmado', a ? a.email_confirmado : true)}</div>
    ${a ? `<p class="small" style="grid-column:1/-1">${t('Cadastro em {criado} · último acesso {ultimo} · acesso: {badge}', { criado: dataHoraBr(a.criado_em), ultimo: a.ultimo_acesso ? dataHoraBr(a.ultimo_acesso) : t('nunca'), badge: `<span class="st ${ACESSO_A[a.acesso][1]}">${t(ACESSO_A[a.acesso][0])}</span>` })}${a.acesso === 'assinatura' ? ' ' + t('até {data}', { data: dataBr(a.pago_ate) }) : a.acesso === 'teste' ? ' ' + t('até {data}', { data: dataBr(diaAntes(a.teste_ate)) }) : ''}</p>` : ''}
    <div class="row" style="grid-column:1/-1"><button class="btn pri">${t('Salvar')}</button><button type="button" class="btn ghost" data-act="aluvolta">${t('Cancelar')}</button></div>
  </form>`;
  if (!a) $('[data-form=alu] [name=nome]').focus();
}
Object.assign(ACT, {
  alusel: b => { ui.alu.sel = b.dataset.id; $$('.grade tr.sel').forEach(t => t.classList.remove('sel')); b.classList.add('sel'); },
  alunovo: () => { ui.alu.edit = 'novo'; render(); },
  aluedit: b => { const U = ui.alu; U.sel = b.dataset.id; U.edit = U.dados.alunos.find(a => a.id === b.dataset.id); render(); scrollTo(0, 0); },
  aluvolta: () => { ui.alu.edit = null; render(); },
  aluexc: b => { ui.alu.sel = ui.alu.conf = b.dataset.id; render(); },
  aluexcno: () => { ui.alu.conf = ''; render(); },
  aluexcok: () => {
    const U = ui.alu, id = U.conf; U.conf = '';
    api('/admin/alunos/' + id, { method: 'DELETE' }).then(r => { toast(r.desativado ? t('O usuário tem movimentação: foi desativado em vez de excluído.') : t('Usuário excluído.')); recarregaAlu(); }).catch(e => { toast(e.message); render(); });
  },
  alupag: b => { ui.alu.pagina += Number(b.dataset.d); carregaAlu(); render(); },
  revpag: b => { ui.rev.pagina += Number(b.dataset.d); ui.rev.lista = null; render(); main.scrollIntoView(); }
});
document.addEventListener('dblclick', e => { const tr = e.target.closest('.grade tr[data-id]'); if (tr && !e.target.closest('.acoes')) ACT.aluedit(tr); });
document.addEventListener('focusin', e => { if (e.target.matches('[data-form=alu] input:not([type=checkbox]), .alubar input')) e.target.select(); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'alucpf') t.value = cpfFmt(t.value);
  if (t.id === 'iain') { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 160) + 'px'; }
});
document.addEventListener('change', e => {
  const c = e.target.dataset.chg, U = ui.alu;
  if (c === 'alusit') { U.sit = e.target.value; U.pagina = 1; carregaAlu(); }
  else if (c === 'aluperfil') { U.perfil = e.target.value; U.pagina = 1; carregaAlu(); }
  else if (c === 'qpor') { ui.q.por = Number(e.target.value); ui.q.pagina = 1; listaQ(); }
  else if (c === 'alupor') { U.por = Number(e.target.value); U.pagina = 1; carregaAlu(); }
  else if (c === 'revpor') { ui.rev.por = Number(e.target.value); ui.rev.pagina = 1; ui.rev.lista = null; render(); }
});
document.addEventListener('submit', e => {
  const f = e.target, k = f.dataset.form, U = ui.alu;
  if (k === 'alubusca' || k === 'alu') e.preventDefault();
  if (k === 'alubusca') { U.busca = String(new FormData(f).get('b')).trim(); U.pagina = 1; carregaAlu(); render(); }
  if (k !== 'alu') return;
  const fd = new FormData(f), a = U.edit === 'novo' ? null : U.edit, btn = f.querySelector('.btn.pri');
  const body = { nome: fd.get('nome'), email: fd.get('email'), cpf: fd.get('cpf'), perfil: fd.get('perfil') || 'aluno', senha: fd.get('senha'), ativo: fd.has('ativo'), email_confirmado: fd.has('email_confirmado') };
  btn.disabled = true;
  api(a ? '/admin/alunos/' + a.id : '/admin/alunos', { method: a ? 'PUT' : 'POST', body })
    .then(r => { toast(t('Usuário salvo.')); U.edit = null; U.sel = r.aluno.id; recarregaAlu(); render(); })
    .catch(e => { toast(e.message); btn.disabled = false; });
});

document.addEventListener('click', e => {
  const sh = $('#sheet'); if (!sh.hidden && (e.target === sh || e.target.closest('#sheet a'))) sh.hidden = true;
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const f = ACT[b.dataset.act]; if (f) f(b, e);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.f === 'busca') { ui.q.f.busca = t.value; ui.q.pagina = 1; listaQ(); }
  if (t.id === 'asscpf') { const d = t.value.replace(/\D/g, '').slice(0, 11); t.value = d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2'); }
  if (t.dataset.chg === 'fcbusca') { ui.fc.busca = t.value; const pos = t.selectionStart; render(); const n = $('[data-chg="fcbusca"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
});
document.addEventListener('change', e => {
  const t = e.target, c = t.dataset.chg;
  if (t.dataset.f && t.dataset.f !== 'busca') { ui.q.f[t.dataset.f] = t.value; ui.q.pagina = 1; listaQ(); return; }
  if (t.form && t.form.dataset.form === 'plano' && ui.cr.cfg && t.name) { ui.cr.cfg[t.name] = t.name === 'horas' ? +t.value : t.value; return; }
  if (c === 'meta') { st.meta = +t.value; save(); render(); }
  else if (c === 'cad') { const n = t.dataset.n, id = sesQ().ids[sesQ().i], l = st.cad[n] || (st.cad[n] = []); if (t.checked) { if (!l.includes(id)) l.push(id); } else st.cad[n] = l.filter(x => x !== id); save(); }
  else if (c === 'simtempo') ui.sim.cfg.tempo = t.checked;
  else if (c === 'fcdisc') { ui.fc.disc = t.value; render(); }
  else if (c === 'resdisc') { ui.res.disc = t.value; render(); }
  else if (c === 'task') { const f = st.plano.feitos; if (t.checked) f[t.dataset.id] = 1; else delete f[t.dataset.id]; save(); render(); }
  else if (c === 'impfile') { const file = t.files && t.files[0]; if (file) file.text().then(x => { $('#impj').value = x; }); }
});
document.addEventListener('submit', e => {
  const f = e.target, k = f.dataset.form; if (!k) return; e.preventDefault(); const fd = new FormData(f);
  if (k === 'novocad') { const n = String(fd.get('n')).trim(); if (n && !st.cad[n]) { st.cad[n] = []; save(); render(); } }
  else if (k === 'novodeck') { const d = { id: 'm' + Date.now().toString(36), disc: String(fd.get('disc')), nome: String(fd.get('nome')).trim(), cards: [] }; st.meus.push(d); ui.fc.edit = d.id; save(); render(); }
  else if (k === 'novocard') { const d = st.meus.find(m => m.id === ui.fc.edit); d.cards.push([String(fd.get('f')).trim(), String(fd.get('v')).trim(), Date.now().toString(36)]); save(); render(); const a = $('[name=f]'); if (a) a.focus(); }
  else if (k === 'plano') {
    const c = ui.cr.cfg; c.obj = String(fd.get('obj')); c.prova = String(fd.get('prova') || ''); c.horas = +fd.get('horas');
    if (!c.dias.length) { toast(t('Escolha pelo menos um dia de estudo.')); return; }
    st.plano = gerarPlano(c); ui.cr.edit = false; ui.cr.cfg = null; ui.cr.sem = 0; save(); render(); scrollTo(0, 0);
  }
  else if (k === 'ia') { const t = String(fd.get('t') || ''); iaEnvia(t); }
  else if (k === 'imp') {
    let o; try { o = JSON.parse(String(fd.get('j') || '')); } catch (err) { ui.imp.msg = t('JSON inválido: {m}', { m: err.message }); render(); return; }
    ui.imp.importando = true; ui.imp.msg = ''; render();
    api('/admin/importar', { method: 'POST', body: o }).then(async r => {
      const n = r.importado;
      ui.imp.msg = t('Importado: {q} questões, {d} baralhos ({c} cards), {r} resumos, {p} pílulas, {s} disciplinas.', { q: n.questoes, d: n.decks, c: n.cards, r: n.resumos, p: n.pilulas, s: n.disciplinas }) + (r.avisos.length ? '\n' + t('Avisos:') + '\n- ' + r.avisos.join('\n- ') : '');
      C = await api('/conteudo'); DISC = C.disciplinas; ui.imp.resumo = null;
    }).catch(err => { ui.imp.msg = t('Erro: {m}', { m: err.message }); }).finally(() => { ui.imp.importando = false; render(); });
  }
  else if (k === 'autq') {
    const A = ui.aut, enviar = e.submitter && e.submitter.value === 'enviar';
    const body = { disc: fd.get('disc'), assunto: fd.get('assunto'), nivel: fd.get('nivel'), dif: +fd.get('dif'), enunciado: fd.get('enunciado'), explicacao: fd.get('explicacao'),
      alts: [0, 1, 2, 3, 4].map(i => String(fd.get('alt' + i) || '')), coment: [0, 1, 2, 3, 4].map(i => String(fd.get('com' + i) || '')), correta: +fd.get('correta'), enviar };
    A.salvando = true; $$('button[name=acao]', f).forEach(x => { x.disabled = true; });
    const id = A.edit.id;
    api('/prof/questoes' + (id ? '/' + encodeURIComponent(id) : ''), { method: id ? 'PUT' : 'POST', body })
      .then(() => { A.edit = null; A.lista = null; toast(enviar ? t('Questão enviada para revisão.') : t('Rascunho salvo.')); render(); scrollTo(0, 0); })
      .catch(err => { toast(err.message); $$('button[name=acao]', f).forEach(x => { x.disabled = false; }); })
      .finally(() => { A.salvando = false; });
  }
  else if (k === 'revrecusa') {
    api('/admin/revisao/' + encodeURIComponent(f.dataset.id), { method: 'POST', body: { acao: 'recusar', motivo: fd.get('motivo') } })
      .then(() => { toast(t('Questão devolvida ao professor.')); ui.rev.recusa = ''; ui.rev.lista = null; render(); })
      .catch(err => toast(err.message));
  }
  else if (k === 'usubusca') { ui.rev.busca = String(fd.get('b') || '').trim(); ui.rev.lista = null; render(); }
  else if (k === 'auth') enviarAuth(f);
  else if (k === 'perfil') {
    api('/me', { method: 'PATCH', body: { nome: fd.get('nome'), objetivo: fd.get('objetivo') } }).then(r => { aluno = r.aluno; ui.imp.msgPerfil = t('Dados salvos.'); }).catch(err => { ui.imp.msgPerfil = err.message; }).finally(render);
  }
  else if (k === 'senha') {
    api('/senha', { method: 'POST', body: { atual: fd.get('atual'), nova: fd.get('nova') } }).then(() => { ui.imp.msgSenha = t('Senha alterada.'); }).catch(err => { ui.imp.msgSenha = err.message; }).finally(render);
  }
});
document.addEventListener('keydown', e => {
  const t = e.target, k = e.key;
  if (t.id === 'iain' && k === 'Enter' && !e.shiftKey) { e.preventDefault(); iaEnvia(t.value); return; }
  if (k === 'Escape') { $('#sheet').hidden = true; if (ui.q.menu) { ui.q.menu = false; render(); } return; }
  if (t.matches('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (t.tagName === 'BUTTON' && (k === 'Enter' || k === ' ')) return;
  const lk = k.toLowerCase(), li = 'abcde'.indexOf(lk) >= 0 ? 'abcde'.indexOf(lk) : '12345'.indexOf(lk);
  if (cur === 'questoes' && sesQ() && !sesQ().fim) {
    if (li >= 0 && k.length === 1) { e.preventDefault(); responder(li); }
    else if (k === 'ArrowRight' || k === 'Enter') ACT.prox(); else if (k === 'ArrowLeft') ACT.ant();
  } else if (cur === 'simulados' && ui.sim.run) {
    const R = ui.sim.run, q = qById(R.ids[R.i]);
    if (li >= 0 && k.length === 1 && li < q.alts.length) { R.ans[q.id] = li; render(); }
    else if (k === 'ArrowRight') ACT.simprox(); else if (k === 'ArrowLeft') ACT.simant();
  } else if (cur === 'flashcards' && ui.fc.ses && ui.fc.ses.fila.length) {
    if (k === ' ' && !ui.fc.ses.vista) { e.preventDefault(); ACT.mostrar(); }
    else if (ui.fc.ses.vista) { const g = ui.fc.ses.modo === 'srs' ? [1, 3, 4, 5]['1234'.indexOf(k)] : [1, 5]['12'.indexOf(k)]; if (g) nota(g); }
  } else if (cur === 'pilulas') { if (k === 'ArrowRight') { e.preventDefault(); pilMove(1); } else if (k === 'ArrowLeft') { e.preventDefault(); pilMove(-1); } }
});

function rota() {
  const h = location.hash.slice(1);
  if (h.startsWith('redefinir-')) { telaAuth('redefinir', '', h.slice(10)); return; }
  if (!aluno) return;
  cur = V[h] ? h : 'inicio';
  $('#sheet').hidden = true;
  if (pilObs && cur !== 'pilulas') { pilObs.disconnect(); pilObs = null; }
  render(); scrollTo(0, 0);
}
window.addEventListener('hashchange', rota);
tick = setInterval(() => {
  const R = ui.sim.run; if (!R || !R.fim) return;
  const left = R.fim - Date.now();
  if (left <= 0) { toast(t('Tempo esgotado. Simulado finalizado.')); simFinaliza(); return; }
  const el = $('#tmr'); if (el) { el.textContent = mmss(left); el.classList.toggle('low', left < 60000); }
}, 1000);

// Sinal de atividade a cada minuto (monitor "On-line agora"); com a Administração aberta, atualiza a lista
setInterval(() => {
  if (!aluno || document.visibilityState !== 'visible') return;
  if (cur === 'admin' && ui.rev.aba === 'geral' && $('#online')) carregaOnline();
  else api('/pulso', { method: 'POST' }).catch(() => { /* ignora */ });
}, 60000);

// Início: link de redefinição, sessão salva ou tela de entrar
(async () => {
  const h = location.hash.slice(1);
  if (h.startsWith('redefinir-')) { telaAuth('redefinir', '', h.slice(10)); return; }
  const aviso = h === 'entrar-confirmado' ? { titulo: t('E-mail confirmado'), texto: t('Sua conta está pronta. Entre com seu e-mail e senha para começar.') }
    : h === 'entrar-link-invalido' ? { titulo: t('Link inválido'), texto: t('Este link de confirmação é inválido ou já foi usado. Se a conta já foi confirmada, é só entrar.'), tipo: 'erro' } : null;
  if (aviso) history.replaceState(null, '', location.pathname);
  if (token && !aviso) {
    try { const me = await api('/me'); await entrarNoApp(me.aluno); return; }
    catch (e) { if (e.status !== 401) { telaAuth('entrar', { titulo: t('Não foi possível entrar'), texto: e.message, tipo: 'erro' }); return; } }
  }
  if (h === 'cadastro') { history.replaceState(null, '', location.pathname + location.search); telaAuth('cadastro'); return; } // botões da homepage
  telaAuth('entrar', aviso);
})();
}
