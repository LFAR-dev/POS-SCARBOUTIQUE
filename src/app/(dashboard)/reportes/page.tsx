import { createClient } from "@/lib/supabase/server";
import { ReportsClient } from "./reports-client";

export const dynamic = "force-dynamic";

export default async function ReportesPage() {
  const supabase = await createClient();

  const { data: categories } = await supabase
    .from("categories")
    .select("id, name")
    .eq("is_active", true)
    .order("name");

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Reportes
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Ventas, cobros, ganancias y gastos por rango de fechas
          </p>
        </div>

        <ReportsClient categories={categories ?? []} />
      </div>
    </div>
  );
}
