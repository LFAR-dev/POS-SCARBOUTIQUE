import { createClient } from "@/lib/supabase/server";
import { CashClient } from "./cash-client";

export const dynamic = "force-dynamic";

export default async function CajaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: openSession } = await supabase
    .from("cash_sessions")
    .select("id, opened_at, initial_cash, notes, status")
    .eq("status", "open")
    .maybeSingle();

  let salesSummary = { count: 0, total: 0, cash: 0 };
  if (openSession) {
    const { data: sales } = await supabase
      .from("sales")
      .select("id, total")
      .eq("cash_session_id", openSession.id)
      .eq("status", "completed");

    const { data: payments } = await supabase
      .from("payments")
      .select("amount, method")
      .in("sale_id", sales?.map((s) => s.id) ?? []);

    salesSummary = {
      count: sales?.length ?? 0,
      total: (sales ?? []).reduce((s, x) => s + Number(x.total), 0),
      cash: (payments ?? [])
        .filter((p) => p.method === "cash")
        .reduce((s, p) => s + Number(p.amount), 0),
    };
  }

  const { data: recentSessions } = await supabase
    .from("cash_sessions")
    .select("id, opened_at, closed_at, initial_cash, expected_cash, actual_cash, difference, status")
    .eq("status", "closed")
    .order("closed_at", { ascending: false })
    .limit(5);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Caja
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Abre y cierra tu jornada de trabajo
          </p>
        </div>

        <CashClient
          openSession={openSession}
          salesSummary={salesSummary}
          recentSessions={recentSessions ?? []}
          userId={user?.id ?? ""}
        />
      </div>
    </div>
  );
}
