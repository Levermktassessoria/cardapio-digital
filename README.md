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

Para dar vida a um cliente novo: criar o `Restaurant` + um `User` (dono/staff) na
base — pode ser manualmente via Prisma Studio (`npx prisma studio`) ou copiando o
`prisma/seed.ts` para um script de onboarding. Todos os dados (mesas, cardápio,
pedidos, promoções, avaliações) já ficam isolados por `restaurantId`.

## Desenvolvimento local

Não precisa de instalar Postgres nem Docker — o dev usa SQLite (ficheiro local).

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

O seed cria um restaurante de demonstração (`demo`) com mesas, cardápio e uma
promoção. Credenciais do painel ficam no `.env` (`SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`).

## Hospedar na Vercel

1. **Base de dados**: troque o `provider` em `prisma/schema.prisma` de `sqlite`
   para `postgresql` e crie uma base Postgres (Vercel Postgres, Neon ou Supabase).
2. **Repositório**: crie um repositório no GitHub com este código e importe-o na
   Vercel (New Project → Import Git Repository).
3. **Variáveis de ambiente** (copiando de `.env.example`): `DATABASE_URL`,
   `NEXTAUTH_SECRET` (gere com `openssl rand -base64 32`), `NEXTAUTH_URL` e
   `NEXT_PUBLIC_SITE_URL` (o domínio final).
4. O `npm run build` já corre `prisma generate` e `prisma db push` antes do build
   do Next.js, então o esquema fica sincronizado automaticamente no deploy.
5. Crie o primeiro restaurante/admin a partir do seu computador, com a
   `DATABASE_URL` de produção definida localmente: `npm run db:seed`.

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
