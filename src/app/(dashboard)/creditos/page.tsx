import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { CreditCard, AlertTriangle, TrendingUp } from "lucide-react";
import { CreditStatementShareButton } from "./credit-statement-share";

export const dynamic = "force-dynamic";

export default async function CreditosPage() {
  const supabase = await createClient();

  const { data: credits } = await supabase
    .from("credits")
    .select(`id, folio, customer_id, customer_name, customer_phone,
      subtotal, discount, total, deposit, paid, balance, purchase_date, due_date, status,
      credit_items (product_name, variant_description, quantity, unit_price, line_total, created_at),
      credit_payments (amount, method, created_at)`)
    .order("created_at", { ascending: false });

  const activeRaw = (credits ?? []).filter((c) => c.status === "active");
  // Los créditos anteriores permanecen en la base; el panel agrupa su saldo por clienta.
  const byCustomer = new Map<string, (typeof activeRaw)[number]>();
  for (const credit of [...activeRaw].sort((a, b) => a.purchase_date.localeCompare(b.purchase_date))) {
    const key = credit.customer_id || credit.id;
    const account = byCustomer.get(key);
    if (!account) {
      byCustomer.set(key, {
        ...credit,
        credit_items: [...credit.credit_items],
        credit_payments: [...credit.credit_payments],
      });
      continue;
    }
    account.total = Number(account.total) + Number(credit.total);
    account.subtotal = Number(account.subtotal) + Number(credit.subtotal);
    account.discount = Number(account.discount) + Number(credit.discount);
    account.deposit = Number(account.deposit) + Number(credit.deposit);
    account.paid = Number(account.paid) + Number(credit.paid);
    account.balance = Number(account.balance) + Number(credit.balance);
    account.credit_items.push(...credit.credit_items);
    account.credit_payments.push(...credit.credit_payments);
    if (credit.due_date < account.due_date) account.due_date = credit.due_date;
  }
  const active = [...byCustomer.values()];
  const historical = (credits ?? []).filter((c) => c.status !== "active");
  const customerIds = Array.from(new Set((credits ?? []).map((c) => c.customer_id).filter((id): id is string => Boolean(id))));
  const { data: customers } = customerIds.length
    ? await supabase.from("customers").select("id, phone").in("id", customerIds)
    : { data: [] as { id: string; phone: string | null }[] };
  const phoneById = new Map((customers ?? []).map((customer) => [customer.id, customer.phone]));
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
              const due = new Date(c.due_date + "T12:00:00");
              const overdue = due < new Date();
              const days = Math.ceil(
                (due.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
              );
              return (
                <div
                  key={c.id}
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
                        {c.folio} · Compra {new Date(c.purchase_date + "T12:00:00").toLocaleDateString("es-MX")} · Vence {due.toLocaleDateString("es-MX")}
                      </p>
                      <p className="mt-1 text-xs text-[#82786E]">
                        Teléfono: {c.customer_phone || (c.customer_id ? phoneById.get(c.customer_id) : null) || "No registrado"}
                      </p>
                      {c.customer_id && <Link href={`/clientes/${c.customer_id}`} className="mt-2 inline-block text-xs font-medium text-[#8C7049] hover:underline">Ver perfil e historial</Link>}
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
                  <CreditBreakdown credit={c} />
                  {c.customer_id && (
                    <div className="mt-3">
                      <CreditStatementShareButton customerId={c.customer_id} label="Ver y compartir PDF de la cuenta" className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#B69A67]/40 bg-[#B69A67]/10 px-3 py-2 text-xs font-semibold text-[#8C7049] transition-colors hover:bg-[#B69A67]/20" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {historical.length > 0 && (
          <div className="mt-8">
            <h2 className="mb-3 font-[family-name:var(--font-playfair)] text-xl text-[#292725]">Historial de créditos</h2>
            <div className="space-y-2">
              {historical.map((c) => (
                <div key={c.id} className="rounded-xl border border-[#E8DFD3] bg-white p-4">
                  <p className="font-medium text-[#292725]">{c.customer_name} · {c.folio}</p>
                  <p className="mt-1 text-xs text-[#82786E]">
                    Teléfono: {c.customer_phone || (c.customer_id ? phoneById.get(c.customer_id) : null) || "No registrado"}
                  </p>
                  <p className="mt-1 text-xs text-[#82786E]">Compra: {new Date(c.purchase_date + "T12:00:00").toLocaleDateString("es-MX")} · {c.status === "paid" ? "Liquidado" : c.status === "cancelled" ? "Cancelado" : c.status}</p>
                  {c.customer_id && <Link href={`/clientes/${c.customer_id}`} className="text-xs font-medium text-[#8C7049] hover:underline">Ver perfil e historial</Link>}
                  <CreditBreakdown credit={c} />
                  {c.customer_id && c.status === "paid" && (
                    <div className="mt-3">
                      <CreditStatementShareButton customerId={c.customer_id} creditId={c.id} label="Compartir comprobante liquidado" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

type CreditRecord = {
  total: number; subtotal: number; discount: number; deposit: number; paid: number; balance: number;
  credit_items: { product_name: string; variant_description: string | null; quantity: number; unit_price: number; line_total: number; created_at: string }[];
  credit_payments: { amount: number; method: string; created_at: string }[];
};
const money = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(n) || 0);

function CreditBreakdown({ credit: c }: { credit: CreditRecord }) {
  const methodLabels: Record<string, string> = { cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia", other: "Otro" };
  return <details className="mt-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] p-3">
    <summary className="cursor-pointer text-xs font-medium text-[#8C7049]">Ver desglose de compra, abonos y saldo</summary>
    <div className="mt-3 space-y-2 border-t border-[#E8DFD3] pt-3 text-xs">
      {(c.credit_items || []).map((it, i) => <div key={i} className="flex justify-between gap-3">
        <div><p className="font-medium text-[#292725]">{it.product_name}</p>
          <p className="text-[#82786E]">{it.variant_description} · {it.quantity} × {money(it.unit_price)}</p>
          <p className="text-[#82786E]">Entregado: {new Date(it.created_at).toLocaleDateString("es-MX")}</p></div>
        <span className="shrink-0">{money(it.line_total)}</span>
      </div>)}
      <div className="space-y-1 border-t border-[#E8DFD3] pt-2">
        <div className="flex justify-between"><span>Subtotal</span><span>{money(c.subtotal)}</span></div>
        {Number(c.discount) > 0 && <div className="flex justify-between"><span>Descuento</span><span>-{money(c.discount)}</span></div>}
        <div className="flex justify-between font-semibold"><span>Total</span><span>{money(c.total)}</span></div>
        <div className="flex justify-between"><span>Anticipo</span><span>{money(c.deposit)}</span></div>
        <div className="flex justify-between"><span>Abonos posteriores</span><span>{money(Math.max(0, Number(c.paid) - Number(c.deposit)))}</span></div>
        <div className="flex justify-between"><span>Abonado</span><span>{money(c.paid)}</span></div>
        <div className="flex justify-between font-semibold text-[#8C7049]"><span>Saldo pendiente</span><span>{money(c.balance)}</span></div>
      </div>
      <p className="border-t border-[#E8DFD3] pt-2 font-semibold text-[#82786E]">Historial de pagos</p>
      {(c.credit_payments || []).length
        ? [...c.credit_payments].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((p, i) => (
          <div key={i} className="flex justify-between gap-3">
            <span className="text-[#82786E]">{new Date(p.created_at).toLocaleDateString("es-MX")} · {methodLabels[p.method] || p.method}</span>
            <span>{money(p.amount)}</span>
          </div>
        ))
        : <p className="text-[#82786E]">Sin pagos registrados</p>}
    </div>
  </details>;
}
