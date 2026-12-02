# Status do projeto e próximos passos

Pra quem (humano ou Claude) for continuar este projeto numa conversa nova: este
ficheiro resume onde as coisas estão e o que falta. O código e o histórico do
git já contam a maior parte da história — isto é só o contexto que não dá pra
adivinhar só lendo o código.

## Onde as coisas vivem

- **Código**: este repositório, GitHub em
  `https://github.com/Levermktassessoria/cardapio-digital`
- **Dois projetos na Vercel, mesmo repositório**:
  - **Teste** (projeto `cardapio-digital`) — deploy automático a cada push na
    `main`. Domínio real:
    **`https://cardapio-digital-five-theta.vercel.app`**
    ⚠️ NÃO é `cardapio-digital.vercel.app` (esse domínio "limpo" pertence a
    outro projeto qualquer dessa conta Vercel, sem relação com este — dá erro
    estranho de rota se usar por engano).
  - **Produção** (projeto `cardapio-digital-producao`) — deploy só quando
    alguém faz push na branch `production`. Domínio:
    `https://cardapio-digital-producao.vercel.app`
- **Banco de dados**: cada projeto tem o seu Postgres (Prisma Postgres,
  criado dentro do painel da Vercel) — são bancos **diferentes**, teste e
  produção não compartilham dados. O `DATABASE_URL` de cada um está nas
  Environment Variables do respectivo projeto na Vercel. Localmente, o
  `.env` desta máquina aponta pro banco de **teste** (não commitado, está no
  `.gitignore`)
- **Fotos do cardápio**: Vercel Blob (uma store por projeto); cai pro
  filesystem local (`public/uploads`) em dev, se `BLOB_READ_WRITE_TOKEN` não
  estiver definido

## Pra continuar numa conversa nova do Claude

1. Abra a conversa com o Claude Code a partir desta pasta (ou peça pra ele
   mudar o diretório de trabalho pra `/Users/eduardo/code/cardapio-digital`
   logo de início).
2. O `.env` já está nesta máquina — não precisa recriar nada pra rodar local
   (`npm install && npm run dev`).
3. Qualquer mudança no `prisma/schema.prisma` precisa de `npx prisma db push`
   — isso só atualiza o banco de **teste** (o que o `.env` local aponta). O
   `npm run build` da Vercel já roda `prisma db push` sozinho a cada deploy,
   então o banco de teste e o de produção (`cardapio-digital-producao`) se
   atualizam cada um no seu próprio deploy — não precisa repetir o passo
   manualmente lá, só esperar o deploy.
4. Pra testar numa pré-visualização de verdade, o jeito que tem funcionado
   bem: pedir pro Claude usar o navegador embutido (ferramenta de preview) pra
   clicar e conferir antes de dar `git push`.

## O que já está pronto (testado em produção)

- Cardápio público por QR code, com carrinho **compartilhado por mesa** (várias
  pessoas na mesma mesa veem e somam ao mesmo pedido)
- Cardápio inteligente por horário (categorias reordenam sozinhas conforme a
  hora do dia), busca, filtros por tag dietética, "Sugestões da casa"
- Preview do prato (foto grande, descrição, quantidade) antes de confirmar
- Pedido por **prato**, não por pedido inteiro: cada prato tem seu próprio
  tempo de preparo, seu próprio relógio de atraso (só começa a contar quando
  a cozinha/balcão clica em "Iniciar preparo" naquele prato), e seu próprio
  destino (Cozinha ou Balcão — bebidas podem ter 0 min de preparo e pular
  direto pra "pronto")
- Telas de Cozinha e Balcão em tempo real (sem cache, atualiza sozinho),
  cards com cor automática (vermelho = atrasado, verde = pronto), pensadas
  pra tablet/iPad (letras grandes)
- Painel admin: Dashboard (com período, taxa de atraso, taxa de cancelamento,
  tempo médio de preparo, gráfico de vendas por hora, pontualidade por
  prato), página de Pedidos com filtros e calendário, Cardápio, Promoções,
  Mesas/QR codes (com impressão/PDF via navegador), Avaliações, Configurações
- **Super admin da agência usa o MESMO painel que os clientes** — login normal
  em `/admin/login`, mesma navegação (Dashboard, Pedidos, Cardápio,
  Promoções, Mesas, Avaliações, Configurações, Minha conta), só que vê um
  seletor de busca no canto superior esquerdo ("🔍 Todos os clientes ▾") em
  vez do nome de um restaurante fixo
- **Busca clientes sem sair da página** — digita o nome, escolhe o restaurante
  (se o cliente tiver mais de um), e a MESMA página recarrega mostrando os
  dados daquele cliente. Sem filtro nenhum: Dashboard/Pedidos mostram a soma
  de todos os clientes; Cardápio/Promoções/Mesas/Avaliações mostram um aviso
  pra buscar um cliente primeiro (editar cardápio não faz sentido "de todos
  juntos"). A troca usa `next-auth` `session.update()`, validado no servidor
  — super admin pode ir pra qualquer restaurante, dono só entre os dele
- **Cliente (model `Client`) agrupa restaurantes** — pausar o cliente bloqueia
  todos os restaurantes dele de uma vez (painel do dono, cardápio público,
  cozinha/balcão); cada restaurante também pode ser pausado individualmente
  dentro de um cliente ativo (ex.: fechou uma filial só). Super admin NÃO é
  bloqueado por pausa — ele continua vendo/editando normalmente mesmo um
  cliente pausado, pra poder reativar ou mexer em algo antes de liberar
- **Gestão de clientes dentro de Configurações** (só super admin vê essa
  seção) — cadastrar cliente novo, adicionar mais restaurantes a um cliente
  existente, pausar/reativar cada nível. Não existe mais página separada
  `/admin/clientes`
- **Dono com mais de um restaurante** (mesmo Cliente) ganha o mesmo seletor,
  só que embaixo do NOME do restaurante (não busca por nome, só lista os dele
  num `<select>`) — troca sem sair da página
- **`/admin/conta`**: qualquer usuário logado (dono, staff, super admin) edita
  o próprio nome/email/senha ali — escopado só à própria conta
- **`/admin/historico`** (só super admin, dentro do painel normal): log de
  ações administrativas — login, criar/pausar/reativar cliente ou
  restaurante, trocar a própria conta, mudanças de cardápio/configurações.
  Não guarda cada pedido/prato (isso já tá em Pedidos)
- `/onboarding`: só serve pra criar o **acesso de super admin** (bootstrap),
  ainda protegido pela senha de agência (`AGENCY_SECRET`) — é uma página de
  uso raro, só quando precisar criar mais um login de agência

## O que falta (combinado com o dono do projeto, ainda não começado)

Referência visual combinada: SipFlow (sipfloweb.com) e Banoffi/Cantina do
Délio (cardapio.banoffi.com.br) — ver `replica/recon.md` e
`replica/features.csv` pro que já foi estudado dessas referências.

1. **Carrossel animado pra categoria de destaque** — quando uma categoria for
   marcada como "destaque", mostrar como carrossel horizontal com animação,
   em vez da grade normal.
2. **Temas sazonais prontos** (Natal, Ano Novo, Páscoa) + liberdade pra criar
   outros modelos visuais (com ou sem animação) pro cardápio público.
3. **Vídeo no cardápio** (estilo SipFlow) — hoje só tem foto por prato.

## Ideia pra mais à frente (ainda não discutida em detalhe)

- Mostrar **pratos específicos** em destaque por janela de hora (não só
  categorias) — baseado no histórico real de vendas por horário. O gráfico
  "Vendas por hora do dia" do dashboard já é a base de dados pra isso. Ver
  nota de memória `project_cardapio_dish_by_hour` (ou perguntar ao dono do
  projeto, já que ele tinha pedido pra guardar isso pra depois).

## Coisas a ter em mente

- O tempo de preparo e o destino (cozinha/balcão) de cada prato ficam
  "congelados" no pedido no momento em que ele é feito (igual o preço) — se
  mudar o cardápio depois, só afeta pedidos novos. Combinado e confirmado
  com o dono do projeto.
- `AGENCY_SECRET` (senha da página `/onboarding`) e `NEXTAUTH_SECRET` estão
  só nas Environment Variables da Vercel e no `.env` local — nunca foram
  commitados, e não devem ser.
- Em produção (`cardapio-digital-producao`), ainda falta criar o primeiro
  acesso de super admin — é só abrir `/onboarding` lá (com o `AGENCY_SECRET`
  daquele projeto) depois que essa mudança for promovida pra branch
  `production`.
