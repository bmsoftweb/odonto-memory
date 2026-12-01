# Histórico de versões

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
