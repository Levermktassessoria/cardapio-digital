import { prisma } from "@/lib/prisma";
import { getRestaurantFilter } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { PageClientFilterBar } from "@/components/PageClientFilterBar";
import { AddCategoryForm } from "./AddCategoryForm";
import { AddItemForm } from "./AddItemForm";
import { ItemRow } from "./ItemRow";
import { CategoryScheduleForm } from "./CategoryScheduleForm";

export default async function CardapioPage() {
  const { session, restaurantId } = await getRestaurantFilter();
  const isSuperAdmin = session.user.role === "SUPER_ADMIN";

  if (!restaurantId) {
    return (
      <div className="space-y-6">
        {isSuperAdmin && <PageClientFilterBar currentRestaurantName={session.user.restaurantName} />}
        <SearchClientPlaceholder what="o cardápio" />
      </div>
    );
  }

  const categories = await prisma.menuCategory.findMany({
    where: { restaurantId },
    orderBy: { order: "asc" },
    include: { items: { orderBy: { order: "asc" } } },
  });

  return (
    <div className="space-y-6">
      {isSuperAdmin && <PageClientFilterBar currentRestaurantName={session.user.restaurantName} />}
      <AddCategoryForm />

      {categories.length === 0 && (
        <p className="text-sm text-neutral-500">Crie uma categoria pra começar a adicionar pratos.</p>
      )}

      {categories.map((category) => (
        <div key={category.id} className="rounded-xl border bg-white p-4">
          <h2 className="mb-1 font-medium">{category.name}</h2>
          <CategoryScheduleForm
            categoryId={category.id}
            startTime={category.startTime}
            endTime={category.endTime}
          />
          <div className="space-y-2">
            {category.items.map((item) => (
              <ItemRow key={item.id} item={item} />
            ))}
            {category.items.length === 0 && (
              <p className="text-sm text-neutral-400">Sem pratos nesta categoria ainda.</p>
            )}
          </div>
          <AddItemForm categoryId={category.id} />
        </div>
      ))}
    </div>
  );
}
