# Cardápio Digital

Cardápio digital por QR code na mesa, com pedidos a sair diretamente numa tela de
cozinha/balcão (tablet ou Smart POS via navegador). Multi-restaurante: um único
projeto/base de dados atende todos os clientes.

Next.js 14 (App Router) + Prisma + NextAuth + Tailwind. Pensado para hospedar na Vercel.

## Como funciona o multi-cliente

Não é preciso criar um projeto Vercel nem uma base de dados por cliente. Cada
restaurante é só um registo `Restaurant` na mesma base, identificado por um `slug`:

- Cardápio público: `/r/<slug>/m/<codigo-da-mesa>`
- Tela da cozinha: `/r/<slug>/cozinha`
- Tela do balcão: `/r/<slug>/balcao`
- Avaliações: `/r/<slug>/avaliar`
- Painel do cliente: `/admin` (login por email/password, vê só o seu restaurante)

Para dar vida a um cliente novo: acesse `/onboarding` (protegido pela senha em
`AGENCY_SECRET`), preencha o nome do restaurante e o email/password do dono — a
conta é criada na hora. Tudo o resto (mesas/QR codes, cardápio, fotos,
promoções) o próprio cliente cadastra sozinho no painel dele. Todos os dados já
ficam isolados por `restaurantId`.

## Desenvolvimento local

O esquema usa Postgres. Pra desenvolver localmente, aponte `DATABASE_URL` no
`.env` pra um Postgres (o mais simples: crie o banco na Vercel primeiro — ver
abaixo — e copie a `DATABASE_URL` de lá, ou rode `vercel env pull .env` depois
de linkar o projeto).

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

O seed cria um restaurante de demonstração (`demo`) com mesas, cardápio e uma
promoção. Credenciais do painel ficam no `.env` (`SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`).

## Hospedar na Vercel

1. **Base de dados**: Storage → Create → Postgres no painel da Vercel.
2. **Storage das fotos**: no painel da Vercel, Storage → Create → Blob. Copie o
   token gerado pra variável `BLOB_READ_WRITE_TOKEN`. Sem isto, as fotos
   enviadas pelo painel desaparecem a cada novo deploy.
3. **Repositório**: crie um repositório no GitHub com este código e importe-o na
   Vercel (New Project → Import Git Repository).
4. **Variáveis de ambiente** (copiando de `.env.example`): `DATABASE_URL`,
   `BLOB_READ_WRITE_TOKEN`, `NEXTAUTH_SECRET` (gere com `openssl rand -base64 32`),
   `NEXTAUTH_URL`, `NEXT_PUBLIC_SITE_URL` (o domínio final) e `AGENCY_SECRET`
   (gere com `openssl rand -base64 18`).
5. O `npm run build` já corre `prisma generate` e `prisma db push` antes do build
   do Next.js, então o esquema fica sincronizado automaticamente no deploy.
6. Depois do primeiro deploy, acesse `https://seu-dominio/onboarding` pra
   cadastrar o primeiro restaurante — não precisa de acesso ao banco nem ao
   terminal.

## Estrutura

- `prisma/schema.prisma` — esquema da base de dados (Restaurant, User, Table,
  MenuCategory/MenuItem, Promotion, Order/OrderItem, Review).
- `src/lib/actions/*` — Server Actions do painel admin (cardápio, mesas,
  promoções, configurações), todas filtradas por `restaurantId` da sessão.
- `src/app/api/orders` — criação de pedidos (cardápio público) e leitura/
  atualização de status (telas de cozinha/balcão, via polling a cada poucos
  segundos).
- `src/app/r/[slug]/...` — páginas públicas por restaurante (cardápio, cozinha,
  balcão, avaliações).
- `src/app/admin/(protected)/...` — painel autenticado do restaurante.
- `src/components/Pixels.tsx` + `src/lib/track.ts` — injeção do Meta Pixel/GA4 e
  dos eventos (visualização, adicionar ao carrinho, pedido enviado), configurados
  por restaurante em **Configurações**.
