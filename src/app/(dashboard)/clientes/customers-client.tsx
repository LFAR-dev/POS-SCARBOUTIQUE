"use client";

import { useState, useTransition } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  X,
  Check,
  Phone,
  Mail,
  AlertTriangle,
  Users,
  ChevronRight,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { createCustomer, updateCustomer, deleteCustomer } from "./actions";

type Customer = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  is_active: boolean;
};

type LayawayInfo = { customer_id: string; balance: number };
type CreditInfo = { customer_id: string; balance: number };
type ActivityInfo = { customer_id: string | null };

export function CustomersClient({
  initial,
  activeLayaways,
  activeCredits,
  recentActivity,
}: {
  initial: Customer[];
  activeLayaways: LayawayInfo[];
  activeCredits: CreditInfo[];
  recentActivity: ActivityInfo[];
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<
    | { type: "create" }
    | { type: "edit"; customer: Customer }
    | { type: "delete"; customer: Customer }
    | null
  >(null);

  const balanceMap = (activeLayaways ?? []).concat(activeCredits ?? []).reduce<
    Record<string, number>
  >((acc, l) => {
    if (!l.customer_id) return acc;
    acc[l.customer_id] = (acc[l.customer_id] ?? 0) + Number(l.balance);
    return acc;
  }, {});

  const frequencyMap = recentActivity.reduce<Record<string, number>>((acc, entry) => {
    if (entry.customer_id) acc[entry.customer_id] = (acc[entry.customer_id] || 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <p className="text-sm text-[#82786E]">
          {initial.length} {initial.length === 1 ? "cliente" : "clientes"}
        </p>
        <button
          onClick={() => setDialog({ type: "create" })}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nueva clienta
        </button>
      </div>

      {initial.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#E8DFD3]">
          <Users className="w-8 h-8 text-[#C8BCAF] mx-auto mb-3" />
          <p className="text-sm text-[#82786E]">Aún no hay clientes registradas</p>
          <p className="text-xs text-[#C8BCAF] mt-1">
            Son opcionales, pero útiles para apartados y créditos
          </p>
        </div>
      ) : (
        <div className="grid gap-2">
          {initial.map((c) => {
            const balance = balanceMap[c.id] ?? 0;
            return (
              <div
                key={c.id}
                className="flex items-center justify-between p-4 bg-white rounded-xl border border-[#E8DFD3] hover:border-[#B69A67] transition-colors group"
              >
                <button
                  onClick={() => router.push(`/clientes/${c.id}`)}
                  className="text-left flex-1 min-w-0"
                >
                  <p className="font-medium text-[#292725] truncate">{c.full_name}</p>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                    {c.phone && (
                      <span className="text-xs text-[#82786E] inline-flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {c.phone}
                      </span>
                    )}
                    {c.email && (
                      <span className="text-xs text-[#82786E] inline-flex items-center gap-1">
                        <Mail className="w-3 h-3" />
                        {c.email}
                      </span>
                    )}
                  </div>
                  {!c.phone && <p className="mt-1 text-xs text-[#A28E7A]">Sin teléfono registrado</p>}
                  {(frequencyMap[c.id] || 0) >= 3 && (
                    <p className="mt-1 text-[11px] font-semibold text-[#7D8F6B]">Clienta frecuente · {frequencyMap[c.id]} operaciones en 90 días</p>
                  )}
                  {balance > 0 && (
                    <p className="text-xs text-[#B69A67] mt-1 font-medium">
                      Saldo pendiente: ${balance.toFixed(2)}
                    </p>
                  )}
                </button>
                <div className="flex items-center gap-1 shrink-0 ml-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDialog({ type: "edit", customer: c });
                    }}
                    className="p-2 rounded-lg text-[#82786E] hover:text-[#292725] hover:bg-[#F0EBE3] transition-colors"
                    aria-label="Editar"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDialog({ type: "delete", customer: c });
                    }}
                    className="p-2 rounded-lg text-[#82786E] hover:text-[#C67B5C] hover:bg-[#C67B5C]/10 transition-colors"
                    aria-label="Eliminar"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => router.push(`/clientes/${c.id}`)}
                    className="p-2 rounded-lg text-[#B69A67] hover:bg-[#B69A67]/10 transition-colors"
                    aria-label="Ver detalle"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(dialog?.type === "create" || dialog?.type === "edit") && (
        <CustomerFormModal
          customer={dialog.type === "edit" ? dialog.customer : null}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.type === "delete" && (
        <DeleteModal customer={dialog.customer} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

function CustomerFormModal({
  customer,
  onClose,
}: {
  customer: Customer | null;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const action = customer
        ? updateCustomer.bind(null, customer.id)
        : createCustomer;
      const result = await action(formData);
      if (result?.error) setError(result.error);
      else {
        router.refresh();
        onClose();
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#292725]/40 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E8DFD3] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#E8DFD3]">
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            {customer ? "Editar clienta" : "Nueva clienta"}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form action={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Nombre completo *
            </label>
            <input
              name="full_name"
              type="text"
              required
              autoFocus
              defaultValue={customer?.full_name ?? ""}
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Teléfono
              </label>
              <input
                name="phone"
                type="tel"
                defaultValue={customer?.phone ?? ""}
                placeholder="Opcional"
                className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Correo
              </label>
              <input
                name="email"
                type="email"
                defaultValue={customer?.email ?? ""}
                placeholder="Opcional"
                className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Notas
            </label>
            <textarea
              name="notes"
              rows={2}
              defaultValue={customer?.notes ?? ""}
              placeholder="Tallas preferidas, cumpleaños, etc."
              className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-10 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 h-10 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {customer ? "Guardar" : "Crear"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteModal({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deleteCustomer(customer.id);
      if (result?.error) setError(result.error);
      else {
        router.refresh();
        onClose();
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#292725]/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl border border-[#E8DFD3] shadow-xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-[#C67B5C]/10 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-[#C67B5C]" />
          </div>
          <div>
            <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
              Eliminar clienta
            </h3>
            <p className="text-sm text-[#82786E] mt-1">
              ¿Eliminar a <strong className="text-[#292725]">{customer.full_name}</strong>?
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
            {error}
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 h-10 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3]"
          >
            Cancelar
          </button>
          <button
            onClick={handleDelete}
            disabled={isPending}
            className="flex-1 h-10 rounded-lg bg-[#C67B5C] hover:bg-[#B36A4D] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}
