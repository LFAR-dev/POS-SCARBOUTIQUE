import { createClient } from "@/lib/supabase/server";
import { CustomersClient } from "./customers-client";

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
