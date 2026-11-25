"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { Download, Image as ImageIcon, Loader2, RefreshCw, Share2, X } from "lucide-react";
import html2canvas from "html2canvas";
import { getCustomerCreditStatement } from "./actions";
import type { CreditStatementData } from "./credit-statement-types";

type Props = {
  customerId: string;
  creditId?: string;
  className?: string;
  label?: string;
};

const currency = (value: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(value) || 0);

function date(value: string) {
  const parsed = new Date(value.length === 10 ? value + "T12:00:00" : value);
  return parsed.toLocaleDateString("es-MX", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "America/Mexico_City",
  });
}

function dateTime(value: string) {
  return new Date(value).toLocaleString("es-MX", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    hour12: true, timeZone: "America/Mexico_City",
  });
}

const paymentMethods: Record<string, string> = {
  cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia", other: "Otro",
};

export function CreditStatementShareButton({
  customerId,
  creditId,
  className,
  label = "Compartir estado de cuenta",
}: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className || "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#B69A67]/40 bg-[#B69A67]/10 px-3 py-2 text-xs font-semibold text-[#8C7049] transition-colors hover:bg-[#B69A67]/20"}
      >
        <ImageIcon className="h-4 w-4 shrink-0" />
        {label}
      </button>
      {open && (
        <CreditStatementModal
          customerId={customerId}
          creditId={creditId}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function CreditStatementModal({
  customerId,
  creditId,
  onClose,
}: {
  customerId: string;
  creditId?: string;
  onClose: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<CreditStatementData | null>(null);
  const [loading, setLoading] = useState(true);
  const [creatingImage, setCreatingImage] = useState(false);
  const [image, setImage] = useState<Blob | null>(null);
  const [imageDimensions, setImageDimensions] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);

  // Cada apertura/actualización consulta nuevamente Supabase; el comprobante no
  // utiliza saldos almacenados previamente en la tarjeta de Crédito.
  useEffect(() => {
    let cancelled = false;
    getCustomerCreditStatement(customerId, creditId)
      .then((result) => {
        if (cancelled) return;
        if (result.error || !result.data) {
          setData(null);
          setError(result.error || "No se pudo consultar el estado de cuenta.");
        } else {
          setError("");
          setData(result.data);
        }
      })
      .catch(() => {
        if (!cancelled) setError("No fue posible consultar el estado de cuenta.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [customerId, creditId, revision]);

  // Preparar la imagen ANTES del clic en Compartir. En iOS/Android el menú
  // nativo requiere una activación del usuario, que puede expirar si se espera
  // a html2canvas dentro del propio manejador del botón.
  useEffect(() => {
    if (!data || !receiptRef.current) return;
    const receipt = receiptRef.current;
    let cancelled = false;
    setCreatingImage(true);
    setImage(null);
    setImageDimensions("");
    setNotice("");

    async function generate() {
      await document.fonts.ready;
      const images = Array.from(receipt.querySelectorAll("img"));
      for (const logo of images) {
        if (!logo.complete) {
          await new Promise<void>((resolve, reject) => {
            const timeout = window.setTimeout(() => reject(new Error("El logotipo tardó demasiado en cargar.")), 12000);
            logo.addEventListener("load", () => { window.clearTimeout(timeout); resolve(); }, { once: true });
            logo.addEventListener("error", () => { window.clearTimeout(timeout); reject(new Error("No fue posible cargar el logotipo de Scarlett Boutique.")); }, { once: true });
          });
        }
        if (!logo.naturalWidth) throw new Error("El logotipo no se cargó correctamente. Revisa su configuración.");
      }
      // Esperar a que el comprobante haya quedado maquetado.
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      if (cancelled) return;
      const width = receipt.offsetWidth;
      const height = receipt.offsetHeight;
      // Hasta 4x (PNG nítido), con presupuesto de memoria para historiales largos.
      const scale = Math.min(4, 4096 / Math.max(1, width), Math.sqrt(22000000 / Math.max(1, width * height)));
      const canvas = await html2canvas(receipt, {
        backgroundColor: "#ffffff",
        scale: Math.max(1, scale),
        useCORS: true,
        allowTaint: false,
        logging: false,
        imageTimeout: 12000,
      });
      const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!png) throw new Error("No se pudo generar la imagen PNG.");
      if (cancelled) return;
      setImage(png);
      setImageDimensions(canvas.width + " × " + canvas.height + " px");
    }

    generate()
      .catch((cause) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Error al preparar la imagen.");
      })
      .finally(() => { if (!cancelled) setCreatingImage(false); });
    return () => { cancelled = true; };
  }, [data]);

  function fileName() {
    const folio = (data?.folios[0] || "cuenta").replace(/[^a-zA-Z0-9-_]/g, "-");
    return "Scarlett-Boutique-Estado-Credito-" + folio + ".png";
  }

  function download() {
    if (!image) return;
    const url = URL.createObjectURL(image);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName();
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function share() {
    if (!image || !data) return;
    setNotice("");
    const file = new File([image], fileName(), { type: "image/png" });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      // No realizar operaciones asincrónicas antes de navigator.share().
      void navigator.share({
        files: [file],
        title: "Estado de cuenta · Scarlett Boutique",
        text: "Estado de cuenta de crédito actualizado de " + data.settings.business_name,
      }).catch((cause: unknown) => {
        if (cause instanceof Error && cause.name === "AbortError") return;
        setError("No se pudo abrir el menú para compartir. Descarga la imagen y envíala desde WhatsApp.");
      });
    } else {
      download();
      setNotice("Imagen PNG descargada. Abre WhatsApp y adjúntala desde tu galería o archivos.");
    }
  }

  function refresh() {
    setLoading(true);
    setData(null);
    setImage(null);
    setError("");
    setNotice("");
    setRevision((n) => n + 1);
  }

  const ready = Boolean(data && image && !creatingImage && !loading);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#292725]/60 p-2 backdrop-blur-[2px] sm:p-5" onClick={onClose}>
      <div className="flex max-h-[96dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#F8F6F2] shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E8DFD3] px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-[family-name:var(--font-playfair)] text-lg font-semibold text-[#292725]">Estado de cuenta de crédito</h2>
            <p className="text-xs text-[#82786E]">Vista previa · PNG de alta resolución · Scarlett Boutique</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={refresh} disabled={loading || creatingImage} aria-label="Actualizar saldo y comprobante" title="Actualizar datos" className="rounded-lg p-2 text-[#82786E] hover:bg-[#E8DFD3] disabled:opacity-40"><RefreshCw className="h-4 w-4" /></button>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 text-[#292725] hover:bg-[#E8DFD3]"><X className="h-5 w-5" /></button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
          {loading && <p className="py-16 text-center text-sm text-[#82786E]">Consultando el saldo y los movimientos más recientes…</p>}
          {data && (
            <div className="mx-auto w-full max-w-[520px] overflow-hidden rounded-xl border border-[#E8DFD3] shadow-sm">
              <CreditStatementReceipt receiptRef={receiptRef} data={data} />
            </div>
          )}
          {creatingImage && <p className="mt-3 flex items-center justify-center gap-2 text-xs text-[#82786E]"><Loader2 className="h-4 w-4 animate-spin" /> Preparando comprobante en alta calidad…</p>}
          {imageDimensions && !creatingImage && <p className="mt-3 text-center text-[11px] text-[#82786E]">PNG listo · {imageDimensions}</p>}
        </div>

        <div className="shrink-0 border-t border-[#E8DFD3] bg-[#F8F6F2] p-3 sm:px-5 sm:py-4">
          {error && <p role="alert" className="mb-3 rounded-lg bg-[#C67B5C]/10 px-3 py-2 text-xs text-[#A34E3B]">{error}</p>}
          {notice && <p role="status" className="mb-3 rounded-lg bg-[#B69A67]/10 px-3 py-2 text-xs text-[#8C7049]">{notice}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={!ready} onClick={download}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-[#D9CCB8] bg-white px-2 text-xs font-semibold text-[#292725] hover:bg-[#F0EBE3] disabled:cursor-not-allowed disabled:opacity-45">
              <Download className="h-4 w-4 shrink-0" /> Descargar PNG
            </button>
            <button type="button" disabled={!ready} onClick={share}
              className="inline-flex h-11 flex-[1.3] items-center justify-center gap-2 rounded-lg bg-[#B69A67] px-2 text-xs font-semibold text-white hover:bg-[#A88A5A] disabled:cursor-not-allowed disabled:opacity-45">
              <Share2 className="h-4 w-4 shrink-0" /> Compartir por WhatsApp
            </button>
          </div>
          <p className="mt-2 text-center text-[10px] leading-relaxed text-[#82786E]">En celulares compatibles se abrirá el menú de compartir: selecciona WhatsApp. En otros dispositivos se descargará el archivo para adjuntarlo.</p>
        </div>
      </div>
    </div>
  );
}

function ReceiptRow({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return <div className={"flex items-baseline justify-between gap-4 text-[12px] " + (strong ? "font-bold text-[#292725]" : "text-[#756B60]")}>
    <span>{label}</span>
    <span className="shrink-0 text-right tabular-nums">{currency(value)}</span>
  </div>;
}

function CreditStatementReceipt({
  data: d,
  receiptRef,
}: {
  data: CreditStatementData;
  receiptRef: Ref<HTMLDivElement>;
}) {
  const additionalPayments = Math.max(0, d.paid - d.deposit);
  return (
    <div ref={receiptRef} className="w-full bg-white text-[#292725]" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <div className="h-[7px] bg-[#B69A67]" />
      <div className="px-6 pb-8 pt-9 sm:px-10">
        <header className="text-center">
          {d.settings.ticket_show_logo && d.settings.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={d.settings.logo_url} crossOrigin="anonymous" alt="Logo de Scarlett Boutique" className="mx-auto mb-4 max-h-[105px] max-w-[220px] object-contain" />
          )}
          <h3 className="break-words text-[24px] font-bold tracking-[0.035em]" style={{ fontFamily: "Georgia, serif" }}>{d.settings.business_name}</h3>
          {d.settings.tagline && <p className="mt-2 break-words text-[10px] font-semibold uppercase tracking-[0.15em] text-[#AE9166]">{d.settings.tagline}</p>}
          <div className="mx-auto my-5 h-px w-24 bg-[#CDBB9F]" />
          <p className="text-[13px] font-bold uppercase tracking-[0.17em] text-[#A88A5A]">Estado de cuenta de crédito</p>
          <p className="mt-2 text-[11px] text-[#82786E]">{d.scope === "paid" ? "CUENTA LIQUIDADA" : "CUENTA ACTIVA"} · Emisión: {dateTime(d.issued_at)}</p>
        </header>

        <section className="mt-7 rounded-lg border border-[#E8DFD3] bg-[#FAF8F5] px-4 py-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#8C7963]">Clienta</p>
          <p className="mt-2 break-words text-[17px] font-bold">{d.customer.full_name}</p>
          {d.customer.phone && <p className="mt-1 text-[11px] text-[#756B60]">Tel. {d.customer.phone}</p>}
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
            <div>
              <p className="text-[#82786E]">Cuenta desde</p>
              <p className="mt-0.5 font-semibold">{date(d.opened_at)}</p>
            </div>
            <div>
              <p className="text-[#82786E]">{d.scope === "paid" ? "Vencimiento registrado" : "Próximo vencimiento"}</p>
              <p className="mt-0.5 font-semibold">{d.due_date ? date(d.due_date) : "Sin fecha"}</p>
            </div>
          </div>
          <p className="mt-3 break-words border-t border-[#E8DFD3] pt-2 text-[10px] text-[#82786E]">Folio{d.folios.length > 1 ? "s" : ""}: {d.folios.join(" · ")}</p>
        </section>

        <section className="mt-8">
          <div className="flex items-end justify-between gap-3 border-b-2 border-[#DACAB4] pb-2">
            <h4 className="text-[12px] font-bold uppercase tracking-[0.1em]">Productos registrados</h4>
            <span className="text-[11px] text-[#82786E]">{d.items.reduce((sum, item) => sum + item.quantity, 0)} pieza(s)</span>
          </div>
          <div className="mt-4 space-y-4">
            {d.items.map((item) => (
              <div key={item.id} className="border-b border-[#F0EBE3] pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[13px] font-bold leading-snug">{item.product_name}</p>
                    {item.variant_description && <p className="mt-1 break-words text-[11px] text-[#756B60]">{item.variant_description}</p>}
                    <p className="mt-1 text-[10px] text-[#82786E]">Fecha de compra: {date(item.created_at)}</p>
                    <p className="mt-1 text-[11px] text-[#756B60]">{item.quantity} × {currency(item.unit_price)} c/u</p>
                  </div>
                  <p className="shrink-0 text-right text-[13px] font-bold tabular-nums">{currency(item.line_total)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6">
          <h4 className="border-b-2 border-[#DACAB4] pb-2 text-[12px] font-bold uppercase tracking-[0.1em]">Resumen de la cuenta</h4>
          <div className="mt-4 space-y-3">
            <ReceiptRow label="Subtotal" value={d.subtotal} />
            {d.discount > 0 && <ReceiptRow label="Descuentos aplicados" value={-d.discount} />}
            <ReceiptRow label="Total de productos" value={d.total} strong />
            <div className="my-3 border-t border-[#E8DFD3]" />
            <ReceiptRow label="Anticipo inicial" value={d.deposit} />
            <ReceiptRow label="Abonos posteriores" value={additionalPayments} />
            <ReceiptRow label="Total abonado" value={d.paid} strong />
          </div>
          <div className="mt-6 rounded-lg border-l-[5px] border-[#B69A67] bg-[#F0EBE3] px-5 py-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#756B60]">Saldo pendiente</p>
            <p className="mt-2 break-words text-[32px] font-bold leading-tight tabular-nums">{currency(d.balance)}</p>
            <p className="mt-1 text-[11px] text-[#756B60]">{d.balance <= 0 ? "Cuenta liquidada" : "Importe pendiente de pago"}</p>
          </div>
        </section>

        <section className="mt-8">
          <div className="flex justify-between gap-3 border-b-2 border-[#DACAB4] pb-2">
            <h4 className="text-[12px] font-bold uppercase tracking-[0.1em]">Historial de abonos</h4>
            <span className="text-[11px] text-[#82786E]">{d.payments.length} movimiento(s)</span>
          </div>
          <div className="mt-3 space-y-3">
            {d.payments.length ? d.payments.map((payment) => (
              <div key={payment.id} className="flex justify-between gap-4 border-b border-[#F0EBE3] pb-2 text-[11px]">
                <div className="min-w-0 text-[#756B60]">
                  <p>{dateTime(payment.created_at)}</p>
                  <p className="mt-1 break-words text-[10px]">{paymentMethods[payment.method] || "Otro"}{payment.reference ? " · Ref. " + payment.reference : ""}</p>
                </div>
                <strong className="shrink-0 text-right text-[12px] tabular-nums text-[#292725]">{currency(payment.amount)}</strong>
              </div>
            )) : <p className="py-2 text-[11px] text-[#82786E]">No hay abonos registrados.</p>}
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-[#82786E]">El historial incluye el anticipo inicial cuando se registró como pago.</p>
        </section>

        <footer className="mt-8 border-t border-[#DACAB4] pt-5 text-center">
          {d.settings.whatsapp_phone && <p className="text-[11px] text-[#756B60]">WhatsApp de la boutique: {d.settings.whatsapp_phone}</p>}
          <p className="mt-2 text-[10px] text-[#82786E]">Estado de cuenta informativo de Scarlett Boutique.</p>
          <p className="mt-1 text-[10px] text-[#82786E]">Los importes corresponden a los registros del sistema al momento de emisión.</p>
        </footer>
      </div>
    </div>
  );
}
