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
  tempo de preparo, seu próprio relógio de atraso, e vai pro **Ambiente**
  (ver abaixo) configurado nele
- **Ambientes** (model `Environment`) — cada restaurante cria quantas telas
  de produção quiser (Cozinha e Balcão já vêm por padrão; dá pra criar Bar,
  Balcão de pizza, etc. em `/admin/ambientes`). Cada ambiente gera sozinho
  sua própria tela pública em `/r/[slug]/[slug-do-ambiente]` e aparece no
  menu lateral ("Telas pra deixar abertas"). Ao criar/editar um prato no
  cardápio, o dono escolhe pra qual ambiente ele vai — isso fica congelado
  (snapshot) no pedido, igual nome/preço. Não dá pra apagar um ambiente que
  ainda tem prato apontando pra ele (pede pra trocar os pratos primeiro)
- **Tela de produção estilo KDS de verdade, sem botões**: toca no PRATO pra
  passar pra próxima etapa sozinho (Recebido → Em preparação → Pronto). Em
  "Prontos", tocar num prato específico entrega só ele; tocar no CARD da
  mesa inteiro entrega todos os pratos daquele card de uma vez (prato
  concluído some de "Prontos" assim que é entregue). Um pedido só fica
  "Concluído" de verdade quando TODOS os pratos, de TODOS os ambientes
  envolvidos, foram entregues individualmente — cada ambiente só entrega os
  pratos dele, no tempo dele
- **Cronômetro ao vivo por prato**: começa a contar assim que o ambiente
  toca em "iniciar preparo", nunca pausa (continua contando mesmo atrasado),
  e só congela quando o prato fica pronto. Fica vermelho piscando assim que
  passa do tempo de preparo configurado. O horário do pedido (quando chegou)
  continua mostrado, só que em local separado do cronômetro, pra não confundir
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
- **Editor de produto em painel grande** (`/admin/cardapio`, clicando num
  prato) — nome, descrição, foto, preço, desconto próprio (% ou € fixo,
  sempre ativo, independente das Promoções), ambiente, tempo de preparo,
  tags, destacar/disponível, remover. Criar prato novo também abre esse
  mesmo painel ("+ Novo prato" em cada categoria)
- **Modificadores** (models `ModifierGroup`/`ModifierOption`) — grupos
  reutilizáveis (ex.: "Tamanho", "Acompanhamento") criados em "Gerir
  modificadores" (dentro de Cardápio) ou direto de um produto ("Adicionar
  modificador"), e ligados a quantos pratos quiser. Cada grupo é Obrigatório
  ou Opcional, e permite só 1 opção ou várias. Serve tanto pra variante
  (tamanho/sabor com preço próprio) quanto pra upsell/cross-sell (extra com
  preço). Opção com preço 0 não soma nada no pedido
- **Cardápio do cliente**: observações por prato (texto livre) e seleção de
  modificadores — obrigatório bloqueia o "Adicionar" até escolher; opcional
  pode pular. Preço do modal atualiza ao vivo somando os extras escolhidos.
  Tudo isso (observações + modificadores escolhidos) vai junto pro pedido e
  aparece na tela de produção do ambiente certo e na página de Pedidos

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
