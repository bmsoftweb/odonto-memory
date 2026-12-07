/**
 * Traduz para inglês e espanhol todo o conteúdo publicado que ainda não tem tradução (tabela `traducoes`).
 * Pode parar e rodar de novo: grava a cada lote e pula o que já está traduzido.
 * Uso: npx tsx scripts/traduzir-conteudo.ts [en|es]
 */
import 'dotenv/config';
import { pool } from '../server/db.js';
import { carregarConteudo } from '../server/conteudo.js';
import { unidades, textosDe, hashTexto, mapaTraducoes, traduzirUnidades, gravarTraducoes, type Idioma } from '../server/traducao.js';

const LOTE = 8; // unidades por chamada à IA
const PARALELO = 8; // chamadas ao mesmo tempo

const idiomas = (process.argv[2] ? [process.argv[2]] : ['en', 'es']) as Idioma[];
const todas = unidades(await carregarConteudo(false, 'pt'));

for (const idioma of idiomas) {
  const tem = await mapaTraducoes(idioma);
  const faltam = todas.filter((u) => textosDe(u).some((s) => !tem.has(hashTexto(s))));
  const lotes: any[][] = [];
  for (let i = 0; i < faltam.length; i += LOTE) lotes.push(faltam.slice(i, i + LOTE));
  console.log(`[${idioma}] ${faltam.length} de ${todas.length} unidades a traduzir, ${lotes.length} lotes`);

  let feitos = 0, falhas = 0;
  const trabalhar = async () => {
    for (let lote; (lote = lotes.shift()); ) {
      for (let tentativa = 1; tentativa <= 3; tentativa++) {
        try {
          const pares = await traduzirUnidades(lote, idioma);
          await gravarTraducoes(pares, idioma);
          if (pares.length) break;
          throw new Error('resposta fora do formato');
        } catch (e: any) {
          if (/spending cap|credits are depleted/.test(e.message)) { lotes.length = 0; falhas++; console.error(`[${idioma}] sem crédito: parando`); break; }
          if (tentativa === 3) {
            // Último recurso: uma unidade por chamada (um item problemático não derruba os outros 7)
            if (lote.length > 1 && e.message === 'resposta fora do formato') { lotes.push(...lote.map((u: any) => [u])); break; }
            falhas++; console.error(`[${idioma}] lote falhou: ${e.message}`);
          }
          else await new Promise((r) => setTimeout(r, 5000 * tentativa));
        }
      }
      if (++feitos % 10 === 0) console.log(`[${idioma}] ${feitos} lotes feitos`);
    }
  };
  await Promise.all(Array.from({ length: PARALELO }, trabalhar));
  console.log(`[${idioma}] fim: ${feitos} lotes, ${falhas} com falha (rode de novo para tentar outra vez)`);
}
await pool.end();
