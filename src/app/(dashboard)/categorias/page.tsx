import { createClient } from "@/lib/supabase/server";
import { CategoriesClient } from "./categories-client";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const supabase = await createClient();

  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, description, is_active")
      .order("name", { ascending: true }),
    supabase
      .from("products")
      .select("category_id")
      .eq("is_active", true),
  ]);

  const counts: Record<string, number> = {};
  (products ?? []).forEach((p: any) => {
    if (p.category_id) {
      counts[p.category_id] = (counts[p.category_id] ?? 0) + 1;
    }
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Inventario
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Gestiona las categorías de tu catálogo
          </p>
        </div>

        <CategoriesClient initial={categories ?? []} counts={counts} />
      </div>
    </div>
  );
}
