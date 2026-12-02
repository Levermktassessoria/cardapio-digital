import { ClientRestaurantPicker } from "@/components/ClientRestaurantPicker";

export function PageClientFilterBar({ currentRestaurantName }: { currentRestaurantName: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-white p-3">
      <span className="text-sm text-neutral-500">Cliente:</span>
      <ClientRestaurantPicker currentRestaurantName={currentRestaurantName} />
    </div>
  );
}
