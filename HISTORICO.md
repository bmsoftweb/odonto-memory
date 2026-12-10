# Histórico de versões

## 0.1.28 — 10/12/2026
- Teste grátis passou de 14 para 7 dias. Quem se cadastrou antes de 10/12/2026 às 08:35 continua com os 14 dias.
- Janela de cadastro com o novo prazo, em português, inglês e espanhol.

## 0.1.27 — 09/12/2026
- Reenvio da confirmação do cadastro: quem ainda não confirmou o e-mail e entra com a senha certa recebe o link de novo, com o aviso para olhar também o spam.
- Cadastrar de novo com o mesmo e-mail e a mesma senha também reenvia o link (resolve o caso de o primeiro envio ter falhado); com outra senha, o app só orienta a entrar, para ninguém disparar e-mails ao endereço de outra pessoa.
- O link reenviado é o mesmo do primeiro e-mail, que continua valendo.

## 0.1.26 — 08/12/2026
- Cobrança dos alunos passou do Asaas para o Stripe: assinaturas mensal, semestral e anual no cartão, e "1 mês" avulso com as formas de pagamento da configuração própria no Stripe (`STRIPE_CONFIG_AVULSO`).
- O aluno paga na página do Stripe; o app não pede mais o CPF.
- Novo botão "Trocar cartão" para quem tem assinatura.
- Quem assina durante o período grátis, ou com mês avulso ainda valendo, só é cobrado quando o acesso atual termina (faltando menos de 2 dias, cobra na hora e soma os dias que restam).
- Avisos de pagamento recebidos em `/api/stripe/webhook`, com assinatura conferida (migration 010); variáveis novas: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` e `STRIPE_CONFIG_AVULSO`.
- Novo `scripts/testar-stripe.ts`, que confere as regras da cobrança sem acessar o Stripe.

## 0.1.25 — 06/12/2026
- O cadastro grava de qual anúncio o aluno veio (`utm_campaign` e `utm_content`, migration 009); a consulta de cadastros e pagantes por anúncio está no próprio arquivo da migration.
- Link com `#cadastro` abre direto a janela "Criar conta grátis"; a homepage usa esse link nos botões de começar.
- Janela de cadastro com link para a política de privacidade.
- Pixel da Meta preparado (`public/medicao.js`): conta criada e plano escolhido, só com o aceite do aluno; fica desligado até o número do Pixel ser preenchido.

## 0.1.24 — 06/12/2026
- Banco com 30.072 questões no ar, todas em português, inglês e espanhol: provas de concursos, residências (USP/FUVEST, UFRGS, UEPA, Unicamp, UFF) e a base MedMCQA traduzida.
- Gabaritos das provas novas conferidos com o documento oficial: 334 respostas corrigidas e 408 questões tiradas do ar (anuladas, sem gabarito oficial ou com texto que não batia com a prova).
- Novos scripts de conteúdo: `extrair-prova.ts` (converte prova e gabarito em PDF), `conferir-gabaritos.ts` (relê só o gabarito e aponta divergências), `corrigir-gabarito.ts` (aplica correções no banco, guardando o estado anterior) e `traduzir-medmcqa.ts`.
- `importar.ts` ganhou a opção `--publicar` e grava a versão em inglês que vier junto; `traduzir-conteudo.ts` para quando o crédito da IA acaba.

## 0.1.23 — 05/12/2026
- App em três idiomas (português, inglês e espanhol): bandeiras na tela de login, no menu lateral e em "Minha conta"; a escolha fica guardada no aparelho e o link da homepage abre o app no idioma da página (`?lang=en` / `?lang=es`).
- Questões, alternativas, comentários, flashcards, resumos, pílulas e nomes das disciplinas vêm traduzidos no idioma escolhido (tabela `traducoes`, migration 008); o que ainda não tem tradução aparece em português.
- Tradução do conteúdo feita pelo Gemini com o script `scripts/traduzir-conteudo.ts` (retoma de onde parou); questão aprovada na revisão é traduzida automaticamente.
- A Cúspide IA responde no idioma do aluno; e-mails de cadastro e de nova senha saem no idioma escolhido.
- Datas e valores no formato do idioma; a tela de planos avisa, em inglês e espanhol, que o pagamento é só no Brasil, em reais e com CPF.

## 0.1.22 — 04/12/2026
- Plano "1 mês": o QR Code do Pix é gerado antes de abrir a fatura, para a opção Pix já aparecer na primeira vez.

## 0.1.21 — 04/12/2026
- Plano "1 mês" avulso passa a custar R$ 39,90 (antes usava o preço do mensal); pode ser trocado pela variável PRECO_AVULSO.

## 0.1.20 — 04/12/2026
- E-mails do app (confirmação de cadastro, senha etc.) com novo visual: letra Jost, alinhados à esquerda, nome ODONTOmemory no topo, cores do app no título e no botão, link reserva clicável e rodapé separado.

## 0.1.19 — 04/12/2026
- Novo plano "1 mês": pagamento único por Pix, boleto ou cartão, sem renovação; depois de pago dá para comprar outro mês ou assinar, e a cobrança vence no fim do período já pago (migration 006).
- Assinaturas (mensal, semestral e anual) pagas no Checkout do Asaas só com cartão de crédito (sem débito, Pix ou boleto), renovando sozinhas no mesmo cartão; o webhook liga a assinatura criada no Asaas ao aluno pelo id do Checkout (migration 007).
- Tela de assinatura: cada plano mostra a forma de pagamento e os botões dos planos ficam alinhados.

## 0.1.18 — 04/12/2026
- "Criar conta grátis" abre numa janela sobre o login (fecha no X, Esc ou "Já tenho conta: entrar"); em caso de erro a janela continua aberta com os dados preenchidos.
- As janelas de mensagem da tela de login fecham sozinhas em 15 segundos.

## 0.1.17 — 03/12/2026
- Tela de login: mensagens (conta criada, e-mail confirmado, link enviado, senha alterada, sessão expirada, link inválido e erros como senha errada ou cadastro sem confirmar) numa janela no centro da tela, que só fecha no OK ou Esc, no lugar da faixa e do aviso que sumia sozinho.
- Sair da conta não mostra mais mensagem; o endereço é limpo depois do aviso de confirmação, para não repetir ao recarregar.

## 0.1.16 — 02/12/2026
- Banco de questões paginado (20, 50 ou 100 por página, com Anterior/Próxima); filtros e busca voltam para a página 1 e "Resolver" continua valendo para todas as filtradas.
- Desempenho: o quadro "questões respondidas" abre o banco de questões só com as que o aluno respondeu; novo status "Respondidas" no filtro.

## 0.1.15 — 02/12/2026
- Administração: card "On-line agora" na aba Geral com quem está usando o app (atividade nos últimos 3 minutos): nome, e-mail, perfil, acesso e última atividade; atualiza sozinho a cada minuto.
- O app aberto manda um sinal de atividade por minuto; o "último acesso" dos usuários e o indicador "ativos em 7 dias" passam a contar o uso do app, não só o login.

## 0.1.14 — 02/12/2026
- Tela de login: "Odontologia" do título "Estudos de Odontologia" na mesma cor rosa da logo (do "ODONTO" e do fundo do dente).

## 0.1.13 — 01/12/2026
- "Esqueci a senha": assunto do e-mail com a hora de Brasília, para cada pedido chegar como e-mail novo (o Gmail agrupava os pedidos na mesma conversa).

## 0.1.12 — 01/12/2026
- App renomeado de Esmalte para ODONTOmemory: título, logo do menu e do topo, tela de login, e-mails, cobrança do Asaas e apresentação da Cúspide. Repositório agora em `bmsoftweb/odonto-memory`.
- Marca: "ODONTO" na cor de destaque da paleta e "memory" menor, em cinza claro; ícone do dente branco sobre fundo rosa da paleta, sem sombra.
- Mantidos de propósito: nome do banco (`esmalte`) e as chaves guardadas no navegador, para ninguém perder a sessão nem o progresso.

## 0.1.11 — 02/12/2026
- Tabelas com o conteúdo das linhas centralizado na vertical (texto alinhado com os botões).
- Lista de professores: título da coluna "Publicadas" alinhado à direita, como os números.

## 0.1.10 — 02/12/2026
- Tela de login no padrão dos apps BMsoft (modelo: erp-compras): painel com ilustração de estudo/odontologia, campos com ícone, olho para mostrar a senha, "Lembrar neste dispositivo" (guarda só o e-mail, com Limpar), botão de tema claro/escuro e rodapé com a versão. Criar conta, Esqueci a senha e Nova senha no mesmo visual.
- Erros do login aparecem no aviso flutuante vermelho no canto inferior direito (fecha no X ou em 10 s).

## 0.1.9 — 02/12/2026
- Cúspide: depois de cada resposta, mostra até 3 questões do banco sobre o mesmo assunto (busca pelas palavras da pergunta e da resposta); clicar abre a resolução dessas questões.

## 0.1.8 — 01/12/2026
- Card "Comentário" das questões em azul claro (antes rosado, que lembrava erro), com versão para o tema escuro.

## 0.1.7 — 01/12/2026
- Nova origem de questão "Teste de Progresso" (`sql/005_origem_teste_progresso.sql`), com filtro na tela de Questões; questões importadas com essa origem também entram em revisão.

## 0.1.6 — 01/12/2026
- Revisão das questões paginada (20, 50 ou 100 por página, com Anterior/Próxima em cima e embaixo); o número de pendentes mostra o total da fila.
- "Carregando seu material…" centralizado na tela.
- Script `scripts/importar.ts` para importar JSONs de conteúdo direto no banco; `scripts/baixar-enem.mjs` não repete a questão da borda das páginas da API.

## 0.1.5 — 01/12/2026
- Questões de prova (concurso, residência, vestibular, ENADE) importadas entram "em revisão" e só aparecem para os alunos depois de aprovadas; reimportar não muda o status de quem já existe e o aviso da importação diz quantas ficaram aguardando.
- Administração em duas abas: "Geral" (indicadores, questões difíceis, professores, importação) e "Revisão das questões" (com o número de pendentes); a revisão lista também as importadas, com a fonte.
- Questões podem mostrar figuras (`![](url)` no texto) e novo script `scripts/baixar-enem.mjs` que gera JSONs de importação das provas do ENEM.
- Alinhamentos: cabeçalho do resumo (botão "Resumos" e disciplina) e da questão ("Banco", "Questão 01/…" e "Salvar").

## 0.1.4 — 01/12/2026
- Fonte das questões: origem (Questão Esmalte, professor, concurso, residência, vestibular, ENADE), banca, instituição, ano, cargo, número na prova e "adaptada" (`sql/004_fonte_questoes.sql`). A questão mostra a fonte abaixo do enunciado ("VUNESP · 2025 · Prefeitura de Itatiba-SP · …"), a lista mostra banca e ano, e o banco de questões ganhou filtros de Origem, Banca e Ano; a busca também procura na fonte.
- Importação de conteúdo grava o bloco `fonte` de cada questão; questões de professores ficam com origem "professor".
- Cúspide: caixa de mensagem com botão de enviar (ícone) e campo que cresce com o texto.

## 0.1.3 — 01/12/2026
- Tela "Usuários" (antes "Alunos"): corrigido o clique em "usuários cadastrados" que não abria a tela; novo filtro por perfil (Todos, Administrador, Alunos, Professores).
- Campos de seleção com chevron fino e folga da borda no lugar da seta nativa.

## 0.1.2 — 01/12/2026
- Administração: tela "Alunos" (clique em "alunos cadastrados") com busca, filtro ativos/inativos, paginação, inclusão, edição (perfil, CPF, senha, ativo, e-mail confirmado) e exclusão; quem tem movimentação é só desativado.
- Assinatura: quem cancela e assina de novo não perde o período já pago (o acesso soma todas as assinaturas e a nova cobrança vence no fim do período pago).
- Ajustes visuais: card "Importar conteúdo" sem espaços sobrando e espaço acima dos indicadores da Administração.

## 0.1.1 — 01/12/2026
Primeira versão no GitHub.
- Professores parceiros: perfil `professor`, tela "Minhas questões" (rascunho, envio para revisão, recusa com motivo) e revisão pelo administrador; questão publicada mostra o autor (`sql/002_professores.sql`).
- Assinatura dos alunos pelo Asaas: planos mensal, semestral e anual, 14 dias de teste, versão gratuita limitada, webhook de pagamentos (`sql/003_assinaturas.sql`).
- Visual: paleta Odontologia, letras menores, conteúdo em toda a largura, tema claro/escuro em Minha conta.
- Menu: nome do usuário no menu lateral e no topo do celular, botão Sair ao lado do nome e no "Mais" do celular.
