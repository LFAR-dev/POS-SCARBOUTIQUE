"use client";

import { useEffect, useState } from "react";
import { ArrowLeftRight, Loader2, ShieldCheck, X } from "lucide-react";
import { LayawayExchangeModal } from "@/app/(dashboard)/apartados/layaway-exchange-modal";

type ExchangeLayaway = {
  id: string;
  folio: string;
  customer_name: string;
  status: string;
  subtotal: number;
  discount: number;
  total: number;
  deposit: number;
  paid: number;
  balance: number;
  layaway_items: Array<{
    id: string;
    variant_id: string | null;
    product_name: string;
    variant_description: string | null;
    sku: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }>;
};

type ExchangeVariant = {
  id: string;
  product_id: string;
  sku: string;
  size: string | null;
  color: string | null;
  price: number;
  stock: number;
  products: { name: string };
};

type ExchangeData = {
  layaways: ExchangeLayaway[];
  variants: ExchangeVariant[];
};

export function AssistantLayawayExchange({
  onClose, onCompleted,
}: {
  onClose: () => void;
  onCompleted: () => void;
}) {
  const [records, setRecords] = useState<ExchangeData | null>(null);
  const [selected, setSelected] = useState<ExchangeLayaway | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/ayuda-scarlett/acciones/intercambio", {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async response => {
        const payload = await response.json() as Partial<ExchangeData> & {error?: string};
        if (!response.ok || !Array.isArray(payload.layaways) || !Array.isArray(payload.variants)) {
          throw new Error(payload.error ?? "No se pudieron consultar los apartados.");
        }
        return {layaways:payload.layaways,variants:payload.variants};
      })
      .then(data => setRecords(data))
      .catch(cause => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Error al cargar los apartados.");
        }
      });
    return () => controller.abort();
  }, []);

  if (selected && records) {
    return (
      <LayawayExchangeModal
        layaway={selected}
        variants={records.variants}
        onClose={() => setSelected(null)}
        onSuccess={onCompleted}
      />
    );
  }

  const filtered = (records?.layaways ?? [])
    .filter(l => l.layaway_items?.some(item => item.variant_id))
    .filter(l => !search.trim() || [l.folio,l.customer_name]
      .some(s => s.toLocaleLowerCase("es-MX").includes(search.trim().toLocaleLowerCase("es-MX"))));

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-[#292725]/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="presentation"
      onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label="Seleccionar apartado para cambio de prenda"
        onClick={e => e.stopPropagation()}
        className="flex max-h-[95dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-2xl border border-[#E8DFD3] bg-[#FFFEFC] shadow-2xl sm:rounded-2xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E8DFD3] bg-[#FAF8F5] p-4 sm:p-5">
          <div>
            <h2 className="flex items-center gap-2 font-[family-name:var(--font-playfair)] text-lg font-semibold text-[#292725]">
              <ArrowLeftRight className="h-5 w-5 text-[#8C7049]"/> Cambiar prenda
            </h2>
            <p className="mt-1 text-xs text-[#82786E]">
              Elige un apartado no entregado. Ninguna prenda se modifica sin tu confirmación.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 text-[#82786E] hover:bg-[#F0EBE3]">
            <X className="h-5 w-5"/>
          </button>
        </header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          {!records && !error && (
            <p className="flex items-center gap-2 text-sm text-[#786D62]">
              <Loader2 className="h-4 w-4 animate-spin"/> Consultando apartados y existencias…
            </p>
          )}
          {error && <p role="alert" className="rounded-lg bg-[#C67B5C]/10 p-3 text-sm text-[#A34E3B]">{error}</p>}
          {records && (
            <>
              <label htmlFor="assistant-layaway-filter" className="block text-xs font-semibold text-[#786D62]">
                Buscar por folio o nombre
              </label>
              <input id="assistant-layaway-filter" type="search" value={search} onChange={e=>setSearch(e.target.value)}
                placeholder="Folio o clienta"
                className="h-12 w-full rounded-lg border border-[#D9CCB8] bg-white p-3 text-sm text-[#292725]"/>
              <div className="space-y-2">
                {filtered.map(l => (
                  <button key={l.id} type="button" onClick={()=>setSelected(l)}
                    className="flex min-h-14 w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8DFD3] bg-white p-3 text-left hover:border-[#B69A67]">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#292725]">{l.folio} · {l.customer_name}</p>
                      <p className="text-xs text-[#82786E]">
                        {l.layaway_items.length} línea(s) · {l.status==="paid"?"Liquidado, sin entregar":"Activo"}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#8C7049]">Seleccionar</span>
                  </button>
                ))}
                {!filtered.length && (
                  <p className="rounded-xl border border-dashed border-[#E8DFD3] p-5 text-center text-sm text-[#82786E]">
                    No hay apartados disponibles con esa búsqueda.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
        <footer className="shrink-0 border-t border-[#E8DFD3] bg-white p-3 text-[11px] text-[#786D62] sm:p-4">
          <ShieldCheck className="mr-1 inline h-4 w-4 text-[#7D8F6B]" />
          Primero verás los precios, el nuevo saldo y las existencias. Después tendrás que confirmar.
        </footer>
      </section>
    </div>
  );
}
