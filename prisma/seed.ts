import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const slug = process.env.SEED_RESTAURANT_SLUG ?? "demo";
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@demo.pt";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "demo1234";

  const existing = await prisma.restaurant.findUnique({ where: { slug } });
  if (existing) {
    console.log(`Restaurante "${slug}" já existe, seed ignorado.`);
    return;
  }

  const restaurant = await prisma.restaurant.create({
    data: {
      slug,
      name: "Tasca do Demo",
      brandColor: "#b4252b",
      googleReviewUrl: "https://g.page/r/exemplo/review",
      client: { create: { name: "Tasca do Demo" } },
    },
  });

  await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 10),
      name: "Admin",
      role: "OWNER",
      restaurantId: restaurant.id,
    },
  });

  const tables = await Promise.all(
    ["Mesa 1", "Mesa 2", "Mesa 3", "Balcão"].map((label, i) =>
      prisma.table.create({
        data: { label, code: `${slug}-t${i + 1}`, restaurantId: restaurant.id },
      })
    )
  );

  const cozinha = await prisma.environment.create({
    data: { name: "Cozinha", slug: "cozinha", order: 0, restaurantId: restaurant.id },
  });
  const balcao = await prisma.environment.create({
    data: { name: "Balcão", slug: "balcao", order: 1, restaurantId: restaurant.id },
  });

  const petiscos = await prisma.menuCategory.create({
    data: { name: "Petiscos", order: 0, restaurantId: restaurant.id },
  });
  const pratos = await prisma.menuCategory.create({
    data: { name: "Pratos principais", order: 1, restaurantId: restaurant.id },
  });
  const bebidas = await prisma.menuCategory.create({
    data: { name: "Bebidas", order: 2, restaurantId: restaurant.id },
  });

  const items = await Promise.all([
    prisma.menuItem.create({
      data: {
        name: "Pão com chouriço",
        description: "Pão caseiro com chouriço assado na brasa",
        priceCents: 450,
        categoryId: petiscos.id,
        restaurantId: restaurant.id,
        environmentId: cozinha.id,
        order: 0,
      },
    }),
    prisma.menuItem.create({
      data: {
        name: "Rissóis de camarão (6 un.)",
        priceCents: 550,
        categoryId: petiscos.id,
        restaurantId: restaurant.id,
        environmentId: cozinha.id,
        order: 1,
      },
    }),
    prisma.menuItem.create({
      data: {
        name: "Bacalhau à Brás",
        description: "Com batata palha, ovo e azeitonas",
        priceCents: 1250,
        categoryId: pratos.id,
        restaurantId: restaurant.id,
        environmentId: cozinha.id,
        order: 0,
      },
    }),
    prisma.menuItem.create({
      data: {
        name: "Francesinha",
        priceCents: 950,
        categoryId: pratos.id,
        restaurantId: restaurant.id,
        environmentId: cozinha.id,
        order: 1,
      },
    }),
    prisma.menuItem.create({
      data: {
        name: "Imperial",
        priceCents: 180,
        categoryId: bebidas.id,
        restaurantId: restaurant.id,
        environmentId: balcao.id,
        prepTimeMinutes: 0,
        order: 0,
      },
    }),
    prisma.menuItem.create({
      data: {
        name: "Água",
        priceCents: 150,
        categoryId: bebidas.id,
        restaurantId: restaurant.id,
        environmentId: balcao.id,
        prepTimeMinutes: 0,
        order: 1,
      },
    }),
  ]);

  await prisma.promotion.create({
    data: {
      title: "Happy Hour Imperial",
      description: "20% de desconto em Imperiais até às 19h",
      discountType: "PERCENT",
      discountValue: 20,
      isActive: true,
      restaurantId: restaurant.id,
      items: { create: [{ menuItemId: items[4].id }] },
    },
  });

  console.log("Seed concluído:");
  console.log(`  Restaurante: ${restaurant.slug}`);
  console.log(`  Admin login: ${adminEmail} / ${adminPassword}`);
  console.log(`  Mesas (códigos): ${tables.map((t) => t.code).join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
