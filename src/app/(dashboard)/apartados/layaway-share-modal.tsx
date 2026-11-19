"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ImageIcon, Loader2, Share2, X } from "lucide-react";
import html2canvas from "html2canvas";
import { getLayawayShareDetails } from "./actions";

type Data = NonNullable<Awaited<ReturnType<typeof getLayawayShareDetails>>["data"]>;
type Props = { layawayId: string; onClose: () => void };

const money = (value: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(value) || 0);
const date = (value: string) =>
  new Date(value.length === 10 ? value + "T12:00:00" : value).toLocaleDateString("es-MX", {
    day: "2-digit", month: "short", year: "numeric",
  });
const methods: Record<string, string> = {
  cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia", other: "Otro",
};

export function LayawayShareModal({ layawayId, onClose }: Props) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getLayawayShareDetails(layawayId)
      .then((result) => {
        if (!active) return;
        if (result.error || !result.data) setError(result.error || "No se pudo consultar el apartado.");
        else setData(result.data);
      })
      .catch(() => { if (active) setError("No se pudo consultar el apartado."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [layawayId]);

  async function exportImage(share: boolean) {
    if (!data || !receiptRef.current || busy) return;
    setBusy(true);
    setError("");
    try {
      const el = receiptRef.current;
      await document.fonts.ready;
      await Promise.all(Array.from(el.querySelectorAll("img")).map(async (img) => {
        if (!img.complete) await new Promise<void>((resolve) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        });
        if (!img.naturalWidth) throw new Error("No se pudo cargar el logotipo del ticket.");
      }));
      const canvas = await html2canvas(el, {
        scale: 3, backgroundColor: "#ffffff", useCORS: true,
        allowTaint: false, logging: false, imageTimeout: 10000,
      });
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("No fue posible generar la imagen.");
      const filename = "apartado-" + data.layaway.folio.replace(/[^a-z0-9_-]/gi, "-") + ".png";
      const file = new File([blob], filename, { type: "image/png" });
      if (share && navigator.canShare?.({ files: [file] }) && navigator.share) {
        try {
          await navigator.share({
            files: [file], title: "Apartado " + data.layaway.folio,
            text: "Estado de tu apartado en " + (data.settings?.business_name || "Scarlett Boutique"),
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
          throw err;
        }
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      if (share) setError("Tu dispositivo no permite compartir archivos directamente. Se descargó la imagen para enviarla.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo generar el comprobante.");
    } finally {
      setBusy(false);
    }
  }

  const l = data?.layaway;
  const s = data?.settings;
  const initialDeposit = Number(l?.deposit || 0);
  const totalPaid = Number(l?.paid || 0);
  const laterPayments = Math.max(0, totalPaid - initialDeposit);
  const payments = [...(l?.layaway_payments || [])].sort((a, b) =>
    a.created_at.localeCompare(b.created_at)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#292725]/50 p-3 sm:p-5" onClick={onClose}>
      <div className="flex max-h-[95dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-[#F8F6F2] shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#E8DFD3] p-4">
          <div>
            <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">Compartir estado del apartado</h2>
            <p className="text-xs text-[#82786E]">Imagen PNG de alta resolución</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 hover:bg-[#E8DFD3]"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto p-3 sm:p-5">
          {loading && <p className="py-12 text-center text-sm text-[#82786E]">Consultando saldo actualizado…</p>}
          {l && (
            <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-xl border border-[#E8DFD3] shadow-sm">
              <div ref={receiptRef} className="w-full bg-white px-7 py-9 text-[#292725] sm:px-10" style={{ fontFamily: "Arial, sans-serif" }}>
                <div className="text-center">
                  {s?.ticket_show_logo && s.logo_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.logo_url} crossOrigin="anonymous" alt="Scarlett Boutique" className="mx-auto mb-4 max-h-28 max-w-[70%] object-contain" />
                  )}
                  <h3 className="font-serif text-2xl font-semibold tracking-wide">{s?.business_name || "Scarlett Boutique"}</h3>
                  {s?.tagline && <p className="mt-1 text-[11px] tracking-[0.2em] text-[#B69A67]">{s.tagline.toUpperCase()}</p>}
                  <div className="my-5 border-t border-[#E8DFD3]" />
                  <p className="text-sm font-semibold tracking-[0.16em] text-[#B69A67]">ESTADO DE APARTADO</p>
                  <p className="mt-1 text-xs text-[#82786E]">Folio {l.folio}</p>
                </div>
                <div className="mt-6">
                  <p className="text-[10px] font-bold tracking-widest text-[#82786E]">CLIENTA</p>
                  <p className="mt-1 break-words text-lg font-semibold">{l.customer_name}</p>
                  <div className="mt-3 space-y-1 text-xs text-[#82786E]">
                    <p>Fecha del apartado: {date(l.created_at)}</p>
                    {l.due_date && <p>Fecha límite: {date(l.due_date)}</p>}
                  </div>
                </div>
                <div className="my-5 border-t border-[#E8DFD3]" />
                <p className="mb-4 text-xs font-semibold tracking-wider text-[#82786E]">PRENDAS APARTADAS</p>
                <div className="space-y-4">
                  {l.layaway_items.map((item, i) => (
                    <div key={i} className="border-b border-[#F0EBE3] pb-3">
                      <p className="break-words text-sm font-semibold">{item.product_name}</p>
                      {item.variant_description && <p className="mt-1 break-words text-xs text-[#82786E]">{item.variant_description}</p>}
                      <div className="mt-1 flex items-start justify-between gap-4 text-xs">
                        <span className="text-[#82786E]">{item.quantity} × {money(item.unit_price)} c/u</span>
                        <span className="shrink-0 font-semibold">{money(item.line_total)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 space-y-2 text-sm">
                  <MoneyRow label="Subtotal" value={l.subtotal} />
                  {Number(l.discount) > 0 && <MoneyRow label="Descuento" value={-Number(l.discount)} />}
                  <MoneyRow label="Total del apartado" value={l.total} strong />
                  <div className="my-4 border-t border-[#E8DFD3]" />
                  <MoneyRow label="Anticipo inicial" value={initialDeposit} />
                  <MoneyRow label="Abonos posteriores" value={laterPayments} />
                  <MoneyRow label="Total abonado" value={totalPaid} strong />
                </div>
                <div className="mt-6 border-l-4 border-[#B69A67] bg-[#F0EBE3] px-4 py-4">
                  <p className="text-xs font-semibold tracking-wider text-[#82786E]">SALDO PENDIENTE</p>
                  <p className="mt-1 text-3xl font-bold">{money(l.balance)}</p>
                </div>
                {payments.length > 0 && (
                  <div className="mt-6">
                    <p className="mb-3 text-xs font-semibold tracking-wider text-[#82786E]">HISTORIAL DE PAGOS</p>
                    <div className="space-y-2">
                      {payments.map((payment, i) => (
                        <div key={i} className="flex justify-between gap-3 text-[11px]">
                          <span className="text-[#82786E]">{date(payment.created_at)} · {methods[payment.method] || "Otro"}</span>
                          <span className="shrink-0 font-semibold">{money(payment.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-7 border-t border-[#E8DFD3] pt-5 text-center">
                  <p className="text-xs font-semibold tracking-wider text-[#B69A67]">{l.status === "paid" ? "APARTADO LIQUIDADO" : "APARTADO ACTIVO"}</p>
                  {s?.whatsapp_phone && <p className="mt-2 text-xs text-[#82786E]">WhatsApp: {s.whatsapp_phone}</p>}
                  <p className="mt-2 text-[11px] text-[#82786E]">Consulta informativa de tu apartado</p>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="border-t border-[#E8DFD3] p-4">
          {error && <p role="alert" className="mb-3 text-xs text-[#A34E3B]">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => exportImage(false)} disabled={!l || busy} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-[#E8DFD3] bg-white text-xs font-medium disabled:opacity-50">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Descargar
            </button>
            <button type="button" onClick={() => exportImage(true)} disabled={!l || busy} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#B69A67] text-white text-xs font-medium disabled:opacity-50">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />} Compartir imagen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MoneyRow({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return <div className={"flex justify-between gap-4 " + (strong ? "font-bold" : "")}>
    <span className={strong ? "text-[#292725]" : "text-[#82786E]"}>{label}</span>
    <span className="shrink-0">{money(value)}</span>
  </div>;
}
