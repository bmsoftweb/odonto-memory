// Medição dos anúncios. Arquivo IGUAL na homepage (homepage/medicao.js) e no app (code/public/medicao.js): mudou um, copie para o outro.
// 1. Na homepage, repassa os utm_* do anúncio para os links do app e das outras páginas (não grava nada no aparelho).
// 2. Pixel da Meta: só carrega com o número abaixo preenchido E depois do aceite. Sem número, nem o aviso aparece.
(() => {
  const PIXEL = ''; // número do Pixel da Meta (público), ex.: '123456789012345'

  const atual = new URL(location.href);
  for (const a of document.querySelectorAll('a[href]')) {
    const u = new URL(a.href, location.href);
    if (u.hostname !== 'app.odontomemory.com.br' && !(u.origin === atual.origin && u.pathname.endsWith('.html'))) continue;
    let mudou = false;
    for (const [k, v] of atual.searchParams) if (k.startsWith('utm_')) { u.searchParams.set(k, v); mudou = true; }
    if (mudou) a.href = u.href;
  }

  // Escolha num cookie do domínio: quem responde na homepage não é perguntado de novo no app
  const DOMINIO = /(^|\.)odontomemory\.com\.br$/.test(location.hostname) ? '; domain=.odontomemory.com.br' : '';
  const gravar = (nome, valor, dias) => { document.cookie = `${nome}=${valor}; path=/; max-age=${dias * 86400}; SameSite=Lax${DOMINIO}`; };
  const escolha = () => (document.cookie.match(/(?:^|; )medicao=(sim|nao)/) || [])[1];
  let ligado = false;

  function ligar() {
    // O link de nova senha traz o código no endereço, que o Pixel enviaria à Meta
    if (ligado || location.hash.startsWith('#redefinir-')) return;
    ligado = true;
    const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
    window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
    f.disablePushState = true; // só os eventos enviados aqui, não cada troca de tela
    const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(s);
    f('set', 'autoConfig', false, PIXEL); // não coletar sozinho cliques e campos da página
    f('init', PIXEL);
    f('track', 'PageView');
  }
  /** Evento padrão da Meta (CompleteRegistration, InitiateCheckout...); sem aceite não faz nada. Nunca passar dados pessoais */
  window.medir = (evento, dados) => { if (ligado) window.fbq('track', evento, dados); };

  const TXT = {
    pt: ['Usamos cookies da Meta para saber quais anúncios trazem alunos. Só com o seu aceite.', 'Recusar', 'Aceitar', 'Política de privacidade'],
    en: ['We use Meta cookies to learn which ads bring students. Only if you accept.', 'Decline', 'Accept', 'Privacy policy (in Portuguese)'],
    es: ['Usamos cookies de Meta para saber qué anuncios traen alumnos. Solo si aceptas.', 'Rechazar', 'Aceptar', 'Política de privacidad (en portugués)'],
  };
  function perguntar() {
    if (document.getElementById('ck')) return;
    const [texto, nao, sim, link] = TXT[document.documentElement.lang.slice(0, 2)] || TXT.pt;
    const d = document.createElement('div');
    d.id = 'ck'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Cookies');
    d.innerHTML = `<style>#ck{position:fixed;left:16px;right:16px;bottom:16px;z-index:30;max-width:560px;margin:auto;padding:16px 18px;border-radius:14px;background:#2a2840;color:#ece6dd;font:400 15px/1.45 Jost,system-ui,sans-serif;box-shadow:0 16px 50px #0006;display:flex;flex-wrap:wrap;gap:12px;align-items:center}
      #ck p{margin:0;flex:1 1 260px}#ck a{color:#f0b5cc}#ck button{height:40px;padding:0 16px;border-radius:10px;border:1px solid #ffffff59;background:none;color:#fff;font:600 15px Jost,system-ui,sans-serif;cursor:pointer}#ck button:hover{background:#ffffff1a}
      body:has(.app):not(.deslogado) #ck{display:none}</style>
      <p>${texto} <a href="https://www.odontomemory.com.br/privacidade.html">${link}</a></p><button type="button">${nao}</button><button type="button">${sim}</button>`;
    const [bNao, bSim] = d.querySelectorAll('button');
    bNao.onclick = () => { gravar('medicao', 'nao', 180); d.remove(); };
    bSim.onclick = () => { gravar('medicao', 'sim', 180); d.remove(); ligar(); };
    document.body.appendChild(d);
  }
  /** Botão "Mudar minha escolha" da política: apaga a escolha e os cookies do Pixel e pergunta de novo */
  window.mudarCookies = () => {
    for (const c of ['medicao', '_fbp', '_fbc']) gravar(c, '', 0);
    if (PIXEL) location.reload(); // recarrega sem o Pixel
  };
  if (PIXEL) { if (escolha() === 'sim') ligar(); else if (!escolha()) perguntar(); }
})();
