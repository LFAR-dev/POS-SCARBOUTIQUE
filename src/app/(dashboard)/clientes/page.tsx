import { createClient } from "@/lib/supabase/server";
import { CustomersClient } from "./customers-client";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function ClientesPage() {
  const supabase = await createClient();

  const { data: customers } = await supabase
    .from("customers")
    .select("id, full_name, phone, email, notes, is_active, created_at")
    .eq("is_active", true)
    .order("full_name");

  const { data: activeLayaways } = await supabase
    .from("layaways")
    .select("customer_id, balance")
    .eq("status", "active");

  const { data: activeCredits } = await supabase
    .from("credits")
    .select("customer_id, balance")
    .eq("status", "active");

  const { count: pendingLinks } = await supabase.from("layaways")
    .select("id", { count: "exact", head: true }).is("customer_id", null);

  const since = new Date(Date.now() - 90 * 86400000).toISOString();
  const [{ data: recentLayaways }, { data: recentCredits }] = await Promise.all([
    supabase.from("layaways").select("customer_id").gte("created_at", since).neq("status", "cancelled"),
    supabase.from("credits").select("customer_id").gte("created_at", since).neq("status", "cancelled"),
  ]);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Clientes
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Historial, apartados y créditos de cada clienta
          </p>
        </div>

        {(pendingLinks ?? 0) > 0 && (
          <div className="mb-5 rounded-xl border border-[#B69A67]/30 bg-[#B69A67]/10 p-4">
            <p className="text-sm font-medium text-[#292725]">
              {pendingLinks} apartado(s) anteriores sin perfil asociado
            </p>
            <p className="mt-1 text-xs text-[#82786E]">Para recuperar su historial, abre cada apartado y elige «Crear/vincular perfil e historial».</p>
            <Link href="/apartados" className="mt-2 inline-block text-xs font-semibold text-[#8C7049] hover:underline">Revisar apartados</Link>
          </div>
        )}
        <CustomersClient
          initial={customers ?? []}
          activeLayaways={activeLayaways ?? []}
          activeCredits={activeCredits ?? []}
          recentActivity={[...(recentLayaways ?? []), ...(recentCredits ?? [])]}
        />
      </div>
    </div>
  );
}
