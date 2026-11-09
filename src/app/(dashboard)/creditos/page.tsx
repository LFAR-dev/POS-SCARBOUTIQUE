import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { CreditCard, AlertTriangle, TrendingUp } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function CreditosPage() {
  const supabase = await createClient();

  const { data: credits } = await supabase
    .from("credits")
    .select("id, folio, customer_id, customer_name, total, paid, balance, purchase_date, due_date, status")
    .order("created_at", { ascending: false });

  const active = (credits ?? []).filter((c) => c.status === "active");
  const overdue = active.filter(
    (c) => new Date(c.due_date) < new Date()
  );
  const totalPending = active.reduce((s, c) => s + Number(c.balance), 0);
  const totalOverdue = overdue.reduce((s, c) => s + Number(c.balance), 0);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Créditos
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Cuentas por cobrar a clientas
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
          <div className="p-4 rounded-xl bg-white border border-[#E8DFD3]">
            <CreditCard className="w-4 h-4 text-[#82786E] mb-1" />
            <p className="text-[10px] text-[#82786E] uppercase tracking-wider">
              Pendiente
            </p>
            <p className="font-[family-name:var(--font-playfair)] text-xl text-[#292725] mt-1">
              ${totalPending.toFixed(2)}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#C67B5C]/10 border border-[#C67B5C]/30">
            <AlertTriangle className="w-4 h-4 text-[#C67B5C] mb-1" />
            <p className="text-[10px] text-[#82786E] uppercase tracking-wider">
              Vencido
            </p>
            <p className="font-[family-name:var(--font-playfair)] text-xl text-[#C67B5C] mt-1">
              ${totalOverdue.toFixed(2)}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#B69A67]/10 border border-[#B69A67]/30">
            <TrendingUp className="w-4 h-4 text-[#B69A67] mb-1" />
            <p className="text-[10px] text-[#82786E] uppercase tracking-wider">
              Activos
            </p>
            <p className="font-[family-name:var(--font-playfair)] text-xl text-[#B69A67] mt-1">
              {active.length}
            </p>
          </div>
        </div>

        {active.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-[#E8DFD3]">
            <CreditCard className="w-8 h-8 text-[#C8BCAF] mx-auto mb-3" />
            <p className="text-sm text-[#82786E]">No hay créditos activos</p>
            <p className="text-xs text-[#C8BCAF] mt-1">
              Crea uno desde el detalle de una clienta
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {active.map((c) => {
              const due = new Date(c.due_date);
              const overdue = due < new Date();
              const days = Math.ceil(
                (due.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
              );
              return (
                <Link
                  key={c.id}
                  href={c.customer_id ? `/clientes/${c.customer_id}` : "/creditos"}
                  className="block p-4 bg-white rounded-xl border border-[#E8DFD3] hover:border-[#B69A67] transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium text-[#292725] truncate">
                          {c.customer_name}
                        </p>
                        {overdue && (
                          <span className="text-[10px] uppercase tracking-wider font-medium text-[#C67B5C] bg-[#C67B5C]/10 px-2 py-0.5 rounded">
                            Vencido
                          </span>
                        )}
                        {!overdue && days <= 7 && (
                          <span className="text-[10px] uppercase tracking-wider font-medium text-[#B69A67] bg-[#B69A67]/10 px-2 py-0.5 rounded">
                            Vence en {days}d
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#82786E] mt-0.5">
                        {c.folio} · Vence {due.toLocaleDateString("es-MX")}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-[#82786E] uppercase tracking-wider">
                        Saldo
                      </p>
                      <p className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
                        ${Number(c.balance).toFixed(2)}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
