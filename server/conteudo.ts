import { pool, lerJson } from './db.js';
import { hashTexto, mapaTraducoes, traduzirConteudo, type Idioma } from './traducao.js';

/**
 * Conteúdo de estudo (disciplinas, questões, baralhos, resumos, pílulas) no formato que o front usa.
 * Fica em cache por 5 minutos por instância; uma importação limpa o cache.
 */
let cache: { dados: any; ate: number } | null = null;
const cacheIdioma = new Map<Idioma, { dados: any; ate: number }>();
export const limparCacheConteudo = () => {
  cache = null;
  cacheIdioma.clear();
};

/** Versão gratuita (fim do teste, sem assinatura): 2 questões por disciplina, 1 baralho e 1 resumo; pílulas inteiras */
function amostra(d: any) {
  const porDisc = new Map<string, number>();
  return {
    ...d,
    questoes: d.questoes.filter((q: any) => { const n = porDisc.get(q.disc) || 0; porDisc.set(q.disc, n + 1); return n < 2; }),
    decks: d.decks.slice(0, 1),
    resumos: d.resumos.slice(0, 1),
    amostra: true,
  };
}

export async function carregarConteudo(soAmostra = false, idioma: Idioma = 'pt') {
  const dados = idioma === 'pt' ? await conteudoCompleto() : await conteudoTraduzido(idioma);
  return soAmostra ? amostra(dados) : dados;
}

/** Conteúdo em inglês/espanhol: o que ainda não foi traduzido continua em português */
async function conteudoTraduzido(idioma: Idioma) {
  const c = cacheIdioma.get(idioma);
  if (c && c.ate > Date.now()) return c.dados;
  const [base, mapa] = await Promise.all([conteudoCompleto(), mapaTraducoes(idioma)]);
  const dados = traduzirConteudo(base, (s) => mapa.get(hashTexto(s)) ?? s);
  cacheIdioma.set(idioma, { dados, ate: Date.now() + 5 * 60 * 1000 });
  return dados;
}

async function conteudoCompleto() {
  if (cache && cache.ate > Date.now()) return cache.dados;
  const [disc] = await pool.query<any[]>('SELECT id, nome, cor FROM disciplinas ORDER BY ordem, nome');
  const [qs] = await pool.query<any[]>(
    `SELECT q.*, a.nome AS autor_nome FROM questoes q LEFT JOIN alunos a ON a.id = q.autor_id
      WHERE q.ativo = 1 AND q.status = 'publicada' ORDER BY q.disciplina_id, q.id`,
  );
  const [ds] = await pool.query<any[]>('SELECT * FROM decks WHERE ativo = 1 ORDER BY ordem, nome');
  const [cs] = await pool.query<any[]>('SELECT id, deck_id, frente, verso FROM cards ORDER BY deck_id, ordem, id');
  const [rs] = await pool.query<any[]>('SELECT * FROM resumos WHERE ativo = 1 ORDER BY ordem, titulo');
  const [ps] = await pool.query<any[]>('SELECT disciplina_id, titulo, texto FROM pilulas WHERE ativo = 1 ORDER BY ordem, id');

  const cardsPorDeck = new Map<string, any[]>();
  for (const c of cs) {
    const l = cardsPorDeck.get(c.deck_id) || [];
    l.push([c.frente, c.verso, String(c.id)]);
    cardsPorDeck.set(c.deck_id, l);
  }
  const dados = {
    disciplinas: disc,
    questoes: qs.map((q) => ({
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
      origem: q.origem,
      ...(q.banca || q.instituicao
        ? { fonte: { banca: q.banca || '', instituicao: q.instituicao || '', ano: q.ano || null, cargo: q.cargo || '', adaptada: !!q.adaptada } }
        : {}),
      ...(q.autor_nome ? { autor: q.autor_nome } : {}),
    })),
    decks: ds.map((d) => ({ id: d.id, disc: d.disciplina_id, nome: d.nome, cards: cardsPorDeck.get(d.id) || [] })),
    resumos: rs.map((r) => ({
      id: r.id,
      disc: r.disciplina_id,
      titulo: r.titulo,
      min: Number(r.minutos),
      intro: r.intro || '',
      secoes: lerJson<any[]>(r.secoes, []),
      macetes: lerJson<string[]>(r.macetes, []),
      questoes: lerJson<string[]>(r.questoes, []),
    })),
    pilulas: ps.map((p) => ({ disc: p.disciplina_id, titulo: p.titulo, texto: p.texto })),
  };
  cache = { dados, ate: Date.now() + 5 * 60 * 1000 };
  return dados;
}

const S = (v: unknown, max: number, padrao = '') => String(v ?? padrao).slice(0, max);
const listaTexto = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x)) : []);
const ORIGENS = ['autoral', 'professor', 'concurso', 'residencia', 'vestibular', 'enade', 'teste_progresso'];
const DE_PROVA = ['concurso', 'residencia', 'vestibular', 'enade', 'teste_progresso'];

/**
 * Importa conteúdo no formato do front ({disciplinas, questoes, decks, resumos, pilulas}).
 * Questões, baralhos e resumos são atualizados pelo id (reimportar não duplica).
 * Cards são identificados pela posição no baralho: o progresso dos alunos (chave deck#card) continua valendo.
 * Pílulas, quando enviadas, substituem todas as existentes.
 */
export async function importarConteudo(o: any) {
  // Questões de prova (concurso, residência, vestibular, ENADE) novas entram "em_revisao"; as demais, publicadas.
  if (!o || typeof o !== 'object') throw Object.assign(new Error('O JSON precisa ser um objeto com disciplinas, questoes, decks, resumos e/ou pilulas.'), { status: 400 });
  const avisos: string[] = [];
  const n = { disciplinas: 0, questoes: 0, decks: 0, cards: 0, resumos: 0, pilulas: 0 };
  let emRevisao = 0;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const discs = Array.isArray(o.disciplinas) ? o.disciplinas : [];
    for (const [i, d] of discs.entries()) {
      if (!d?.id || !d?.nome) { avisos.push(`Disciplina ${i + 1} sem id ou nome.`); continue; }
      await conn.query(
        'INSERT INTO disciplinas (id, nome, cor, ordem) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE nome = VALUES(nome), cor = VALUES(cor), ordem = VALUES(ordem)',
        [S(d.id, 20), S(d.nome, 80), /^#[0-9a-f]{3,8}$/i.test(d.cor) ? d.cor : '#5b6f70', Number(d.ordem ?? i)],
      );
      n.disciplinas++;
    }
    const [dr] = await conn.query<any[]>('SELECT id FROM disciplinas');
    const existe = new Set(dr.map((r) => r.id));
    const discOk = (id: string, onde: string) => {
      if (existe.has(id)) return true;
      avisos.push(`${onde}: disciplina "${id}" não existe (inclua em "disciplinas").`);
      return false;
    };

    for (const [i, q] of (Array.isArray(o.questoes) ? o.questoes : []).entries()) {
      const alts = listaTexto(q?.alts).slice(0, 5);
      const onde = `Questão ${q?.id || i + 1}`;
      if (!q?.id || typeof q.enunciado !== 'string' || alts.length < 2 || !Number.isInteger(q.correta) || q.correta < 0 || q.correta >= alts.length) {
        avisos.push(`${onde}: precisa de id, enunciado, 2 a 5 alternativas e "correta" válida.`);
        continue;
      }
      if (!discOk(q.disc, onde)) continue;
      const f = q.fonte && typeof q.fonte === 'object' ? q.fonte : {};
      const origem = ORIGENS.includes(f.origem) ? f.origem : 'autoral';
      if (f.origem && origem !== f.origem) avisos.push(`${onde}: origem "${f.origem}" inválida, gravada como "autoral".`);
      const txtOuNulo = (v: unknown, max: number) => (v ? S(v, max) : null);
      const int = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
      // Questão de prova nova vai para a fila de revisão; reimportar não muda o status de quem já existe
      const revisar = DE_PROVA.includes(origem);
      const [ja] = await conn.query<any[]>('SELECT 1 FROM questoes WHERE id = ?', [S(q.id, 40)]);
      await conn.query(
        `INSERT INTO questoes (id, disciplina_id, assunto, nivel, dificuldade, enunciado, alternativas, correta, comentarios, explicacao,
           origem, banca, instituicao, ano, cargo, numero_questao, adaptada, ativo, status, enviado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${revisar ? 'NOW()' : 'NULL'})
         ON DUPLICATE KEY UPDATE disciplina_id = VALUES(disciplina_id), assunto = VALUES(assunto), nivel = VALUES(nivel), dificuldade = VALUES(dificuldade),
           enunciado = VALUES(enunciado), alternativas = VALUES(alternativas), correta = VALUES(correta), comentarios = VALUES(comentarios),
           explicacao = VALUES(explicacao), origem = VALUES(origem), banca = VALUES(banca), instituicao = VALUES(instituicao), ano = VALUES(ano),
           cargo = VALUES(cargo), numero_questao = VALUES(numero_questao), adaptada = VALUES(adaptada), ativo = VALUES(ativo)`,
        [S(q.id, 40), q.disc, S(q.assunto, 120, 'Geral'), S(q.nivel, 30, 'Graduação'), [1, 2, 3].includes(q.dif) ? q.dif : 2, q.enunciado,
          JSON.stringify(alts), q.correta, JSON.stringify(listaTexto(q.coment)), S(q.explicacao, 5000),
          origem, txtOuNulo(f.banca, 60), txtOuNulo(f.instituicao, 120), int(f.ano), txtOuNulo(f.cargo, 120), int(f.numero), f.adaptada ? 1 : 0,
          q.ativo === false ? 0 : 1, revisar ? 'em_revisao' : 'publicada'],
      );
      n.questoes++;
      if (revisar && !ja.length) emRevisao++;
    }

    for (const [i, d] of (Array.isArray(o.decks) ? o.decks : []).entries()) {
      const onde = `Baralho ${d?.id || i + 1}`;
      const cards = (Array.isArray(d?.cards) ? d.cards : []).filter((c: any) => Array.isArray(c) && c.length >= 2);
      if (!d?.id || !d?.nome || !cards.length) { avisos.push(`${onde}: precisa de id, nome e cards [[frente, verso]].`); continue; }
      if (!discOk(d.disc, onde)) continue;
      await conn.query(
        'INSERT INTO decks (id, disciplina_id, nome, ativo, ordem) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE disciplina_id = VALUES(disciplina_id), nome = VALUES(nome), ativo = VALUES(ativo), ordem = VALUES(ordem)',
        [S(d.id, 40), d.disc, S(d.nome, 120), d.ativo === false ? 0 : 1, Number(d.ordem ?? i)],
      );
      const [atuais] = await conn.query<any[]>('SELECT id, ordem FROM cards WHERE deck_id = ?', [d.id]);
      const porOrdem = new Map(atuais.map((c) => [Number(c.ordem), c.id]));
      for (const [k, c] of cards.entries()) {
        const id = porOrdem.get(k);
        if (id) await conn.query('UPDATE cards SET frente = ?, verso = ? WHERE id = ?', [String(c[0]), String(c[1]), id]);
        else await conn.query('INSERT INTO cards (deck_id, frente, verso, ordem) VALUES (?, ?, ?, ?)', [d.id, String(c[0]), String(c[1]), k]);
        n.cards++;
      }
      await conn.query('DELETE FROM cards WHERE deck_id = ? AND ordem >= ?', [d.id, cards.length]);
      n.decks++;
    }

    for (const [i, r] of (Array.isArray(o.resumos) ? o.resumos : []).entries()) {
      const onde = `Resumo ${r?.id || i + 1}`;
      if (!r?.id || typeof r.titulo !== 'string') { avisos.push(`${onde}: precisa de id e titulo.`); continue; }
      if (!discOk(r.disc, onde)) continue;
      const secoes = (Array.isArray(r.secoes) ? r.secoes : []).map((s: any) => ({
        t: S(s?.t, 160),
        ...(s?.p ? { p: String(s.p) } : {}),
        ...(Array.isArray(s?.lista) ? { lista: listaTexto(s.lista) } : {}),
        ...(s?.tabela && Array.isArray(s.tabela.cab) && Array.isArray(s.tabela.linhas) ? { tabela: { cab: listaTexto(s.tabela.cab), linhas: s.tabela.linhas.map((l: any) => listaTexto(l)) } } : {}),
      }));
      await conn.query(
        `INSERT INTO resumos (id, disciplina_id, titulo, minutos, intro, secoes, macetes, questoes, ativo, ordem) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE disciplina_id = VALUES(disciplina_id), titulo = VALUES(titulo), minutos = VALUES(minutos), intro = VALUES(intro),
           secoes = VALUES(secoes), macetes = VALUES(macetes), questoes = VALUES(questoes), ativo = VALUES(ativo), ordem = VALUES(ordem)`,
        [S(r.id, 40), r.disc, S(r.titulo, 160), Number(r.min) || 5, S(r.intro, 3000), JSON.stringify(secoes), JSON.stringify(listaTexto(r.macetes)),
          JSON.stringify(listaTexto(r.questoes)), r.ativo === false ? 0 : 1, Number(r.ordem ?? i)],
      );
      n.resumos++;
    }

    if (Array.isArray(o.pilulas) && o.pilulas.length) {
      const validas = o.pilulas.filter((p: any, i: number) => {
        if (!p?.titulo || !p?.texto) { avisos.push(`Pílula ${i + 1}: precisa de titulo e texto.`); return false; }
        return discOk(p.disc, `Pílula ${i + 1}`);
      });
      if (validas.length) {
        await conn.query('DELETE FROM pilulas');
        for (const [i, p] of validas.entries()) {
          await conn.query('INSERT INTO pilulas (disciplina_id, titulo, texto, ordem) VALUES (?, ?, ?, ?)', [p.disc, S(p.titulo, 120), String(p.texto), i]);
          n.pilulas++;
        }
      }
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  limparCacheConteudo();
  if (emRevisao) avisos.unshift(`${emRevisao} questões de prova ficaram aguardando revisão (Administração › Revisão de questões).`);
  return { importado: n, avisos };
}
