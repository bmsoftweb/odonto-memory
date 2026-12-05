// Idioma das telas (pt-BR, en, es). A chave do dicionário é SEMPRE o texto em português exato.
// O conteúdo de estudo (questões, cards etc.) vem do servidor já traduzido pelo cabeçalho X-Idioma.
import en from './i18n/en.json';
import es from './i18n/es.json';

const DIC = { en, es };
const SALVO = 'idioma';

function detecta() {
  let i = null;
  try {
    const u = new URL(location.href), p = u.searchParams.get('lang');
    if (p) { u.searchParams.delete('lang'); history.replaceState(null, '', u.pathname + u.search + u.hash); }
    i = p;
  } catch (e) { /* ignora */ }
  if (['pt', 'en', 'es'].includes(i)) { try { localStorage.setItem(SALVO, i); } catch (e) { /* ignora */ } } // ?lang= da homepage vale para as próximas visitas
  else { try { i = localStorage.getItem(SALVO); } catch (e) { i = null; } }
  if (!['pt', 'en', 'es'].includes(i)) { const n = (navigator.language || 'pt').slice(0, 2).toLowerCase(); i = n === 'en' || n === 'es' ? n : 'pt'; }
  return i;
}

export let idioma = detecta();

const HTML_LANG = { pt: 'pt-BR', en: 'en', es: 'es' };
document.documentElement.lang = HTML_LANG[idioma];

/** Traduz um texto fixo (a chave é o texto em português); {nome} é trocado por vars.nome */
export function t(pt, vars) {
  let s = (DIC[idioma] && DIC[idioma][pt]) || pt;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

export function setIdioma(i) {
  if (!HTML_LANG[i]) return;
  try { localStorage.setItem(SALVO, i); } catch (e) { /* ignora */ }
  idioma = i;
  document.documentElement.lang = HTML_LANG[i];
}

/** Código para toLocaleString / Intl */
export const loc = () => ({ pt: 'pt-BR', en: 'en-US', es: 'es-ES' })[idioma];

/** [código, nome, bandeira] para o seletor */
export const IDIOMAS = [['pt', 'Português', 'br'], ['en', 'English', 'us'], ['es', 'Español', 'es']];
