# ODONTOmemory

Plataforma de estudos de odontologia da BMsoft (no estilo do MedSimple): questões comentadas, simulados, flashcards com repetição espaçada (SM-2), resumos, pílulas, desempenho, cronograma e a tutora Cúspide com IA (Gemini).

Mesmo padrão do BM-Odonto: front em Vite (JavaScript puro, sem framework), API Express em `server/`, MySQL via `.env`, deploy na Vercel com `api/index.ts`.

## Rodar local

```bash
npm install
copy .env.example .env      # preencha MySQL, SESSION_SECRET e ADMIN_EMAILS
npm run db:migrar           # cria o banco (se não existir) e as tabelas de sql/
npm run db:seed             # carrega o conteúdo inicial (scripts/conteudo-inicial.js)
npm run dev                 # http://localhost:3000
```

Sem SMTP no `.env`, o cadastro já entra direto (conta confirmada) e o link de "esqueci a senha" sai no console.

## Vercel

1. Projeto apontando para esta pasta (`code`), framework Vite (o `vercel.json` já define build e rotas).
2. Variáveis de ambiente: as mesmas do `.env.example` (MySQL, `SESSION_SECRET`, `ADMIN_EMAILS`, `APP_URL`, SMTP, `GEMINI_API_KEY`).
3. O MySQL precisa aceitar conexão externa da Vercel (usuário com host `%` e porta liberada no firewall).

## Estrutura

| Pasta / arquivo | O que tem |
|---|---|
| `index.html`, `src/main.js`, `src/styles.css` | Front (telas de entrar/cadastro e o app) |
| `server/app.ts` | Rotas da API |
| `server/auth.ts` | Cadastro, confirmação por e-mail, login (token HMAC de 30 dias), esqueci/redefinir senha |
| `server/conteudo.ts` | Leitura do conteúdo (cache de 5 min) e importação |
| `server/ia.ts` | Cúspide (Gemini), com limite diário por aluno (`IA_LIMITE_DIA`) |
| `sql/001_estrutura.sql` | Tabelas |
| `scripts/` | `migrar.mjs`, `seed.ts` e o conteúdo inicial |

## Banco

- `alunos`: contas (perfil `aluno` ou `admin`; e-mails em `ADMIN_EMAILS` também viram admin).
- `alunos_estado`: progresso de cada aluno em JSON (flashcards, cadernos, cronograma, atividade). Grava a alteração mais recente (`versao` = horário em ms); se outro aparelho salvou depois, a API devolve 409 com o estado do servidor e o front adota.
- `respostas`: uma linha por tentativa. A primeira tentativa de cada aluno gera o **percentual real por alternativa** mostrado depois de responder.
- `disciplinas`, `questoes`, `decks`, `cards`, `resumos`, `pilulas`: conteúdo. JSON fica em colunas TEXT para funcionar igual em MySQL 8 e MariaDB.
- `ia_uso`: chamadas de IA por aluno por dia.

## Conteúdo

O administrador importa pela tela **Administração** (JSON colado ou arquivo). O formato está na própria tela, com exemplo para copiar. Regras:

- Questões, baralhos e resumos são atualizados pelo `id` (reimportar não duplica).
- Cards são identificados pela posição dentro do baralho; o progresso dos alunos continua valendo ao corrigir o texto.
- Pílulas enviadas substituem todas as atuais.
- `correta` começa em 0 (A = 0). Disciplina nova precisa vir em `disciplinas`.

O conteúdo inicial (36 questões, 68 flashcards, 6 resumos, 10 pílulas) é autoral e serve de amostra: precisa de revisão por professores antes de vender.

## API

Públicas: `GET /api/status`, `POST /api/cadastro`, `GET /api/confirmar?token=`, `POST /api/login`, `POST /api/esqueci`, `POST /api/redefinir`.

Com sessão (`Authorization: Bearer <token>`): `GET/PATCH /api/me`, `POST /api/senha`, `GET /api/conteudo`, `GET/PUT /api/estado`, `POST /api/respostas`, `GET /api/questoes/:id/estatistica`, `POST /api/ia/chat`, `POST /api/ia/questao`.

Admin: `GET /api/admin/resumo`, `POST /api/admin/importar`.

## Próximos passos sugeridos

- Assinatura (Stripe, como no BM-Odonto) e liberação por plano.
- Banco de questões grande e revisado; provas na íntegra com licença.
- Videoaulas.
