"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatCents } from "@/lib/money";
import { AddCategoryForm } from "./AddCategoryForm";
import { CategoryEditForm } from "./CategoryEditForm";
import { CategoryScheduleForm } from "./CategoryScheduleForm";
import { CategoryCakeSettingsForm } from "./CategoryCakeSettingsForm";
import { ProductEditDrawer, type ProductItem } from "./ProductEditDrawer";
import { ModifierGroupsPanel } from "./ModifierGroupsPanel";
import { FeaturedGroupsPanel, type FeaturedGroupData } from "./FeaturedGroupsPanel";

type CategoryView = {
  id: string;
  name: string;
  description: string | null;
  startTime: string | null;
  endTime: string | null;
  // Opcionais: as páginas de cardápio customizado/rodízio não lidam com
  // Bolos personalizados e não precisam buscar esses campos.
  isCakeCategory?: boolean;
  minAdvanceNoticeMinutes?: number | null;
  items: ProductItem[];
};

export function CardapioClient({
  categories,
  environments,
  featuredGroups,
  menuId,
  rodizioTiers = [],
  allowCakeCategorySettings = false,
}: {
  categories: CategoryView[];
  environments: { id: string; name: string }[];
  featuredGroups: FeaturedGroupData[];
  menuId: string;
  // Só preenchido na página do Salão — é de lá que um produto normal pode
  // ser marcado como entrada de um nível de rodízio (ver ProductEditDrawer).
  rodizioTiers?: { id: string; name: string }[];
  // Só true na página de Takeaway, e só quando Restaurant.cakeBuilderEnabled
  // — categorias são compartilhadas entre Salão/Takeaway, então o controle
  // de marcar "categoria de bolos" só aparece onde o recurso faz sentido.
  allowCakeCategorySettings?: boolean;
}) {
  const router = useRouter();
  const [editingItem, setEditingItem] = useState<ProductItem | null>(null);
  const [creatingCategoryId, setCreatingCategoryId] = useState<string | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);

  const drawerOpen = !!editingItem || !!creatingCategoryId;
  const cakeCategoryId = categories.find((c) => c.isCakeCategory)?.id ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1">
          <AddCategoryForm />
        </div>
        <button
          onClick={() => setShowLibrary(true)}
          className="shrink-0 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-text hover:bg-bg"
        >
          Gerir modificadores
        </button>
      </div>

      <FeaturedGroupsPanel groups={featuredGroups} />

      {categories.length === 0 && (
        <p className="text-sm text-text-muted">Crie uma categoria pra começar a adicionar pratos.</p>
      )}

      {categories.map((category, index) => (
        <div key={category.id} className="rounded-xl border border-border bg-surface p-4">
          <CategoryEditForm
            categoryId={category.id}
            name={category.name}
            description={category.description}
            itemCount={category.items.length}
            isFirst={index === 0}
            isLast={index === categories.length - 1}
          />
          <CategoryScheduleForm
            categoryId={category.id}
            startTime={category.startTime}
            endTime={category.endTime}
          />
          {allowCakeCategorySettings && (
            <CategoryCakeSettingsForm
              categoryId={category.id}
              isCakeCategory={category.isCakeCategory ?? false}
              minAdvanceNoticeMinutes={category.minAdvanceNoticeMinutes ?? null}
            />
          )}
          <div className="space-y-2">
            {category.items.map((item) => (
              <button
                key={item.id}
                onClick={() => setEditingItem(item)}
                className={`flex w-full items-center gap-3 rounded-lg border border-border px-3 py-2 text-left hover:bg-bg ${
                  !item.isAvailable ? "opacity-60" : ""
                }`}
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-bg">
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-lg text-text-muted">
                      📷
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">
                    {item.name}
                    {item.featuredGroupId && <span className="ml-1 text-amber-500">★</span>}
                  </p>
                  {item.description && (
                    <p className="truncate text-xs text-text-muted">{item.description}</p>
                  )}
                </div>
                <span className="shrink-0 text-sm font-medium text-text">
                  {formatCents(item.priceCents)}
                </span>
              </button>
            ))}
            {category.items.length === 0 && (
              <p className="text-sm text-text-muted">Sem pratos nesta categoria ainda.</p>
            )}
          </div>
          <button
            onClick={() => setCreatingCategoryId(category.id)}
            className="mt-3 w-full rounded-lg border border-dashed border-border py-2 text-sm font-medium text-text-muted hover:bg-bg"
          >
            + Novo prato
          </button>
        </div>
      ))}

      {drawerOpen && (
        <ProductEditDrawer
          key={editingItem?.id ?? `new-${creatingCategoryId}`}
          item={editingItem}
          categoryId={creatingCategoryId ?? ""}
          menuId={menuId}
          environments={environments}
          featuredGroups={featuredGroups}
          rodizioTiers={rodizioTiers}
          cakeCategoryId={cakeCategoryId}
          allowCakeBuilderToggle={allowCakeCategorySettings}
          onClose={() => {
            setEditingItem(null);
            setCreatingCategoryId(null);
            router.refresh();
          }}
        />
      )}

      {showLibrary && (
        <ModifierGroupsPanel
          menuItemId={null}
          cakeBuilderEnabled={allowCakeCategorySettings}
          onClose={() => {
            setShowLibrary(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
