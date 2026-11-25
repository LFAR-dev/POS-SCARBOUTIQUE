"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Image as ImageIcon, Loader2, RefreshCw, Share2, X } from "lucide-react";
import html2canvas from "html2canvas";
import { getCustomerCreditStatement } from "./actions";
import { paginateCreditStatement, type CreditStatementPage } from "./credit-statement-pages";
import type { CreditStatementData } from "./credit-statement-types";

type Props = { customerId: string; creditId?: string; className?: string; label?: string };
type ReadyPage = { blob: Blob; url: string; width: number; height: number };

const PAGE_WIDTH = 720;
const HIGH_QUALITY_SCALE = 3.5;
const money = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(n) || 0);

const date = (value: string) => new Date(value.length === 10 ? value + "T12:00:00" : value)
  .toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Mexico_City" });

const dateTime = (value: string) => new Date(value)
  .toLocaleString("es-MX", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit",
    minute: "2-digit", hour12: true, timeZone: "America/Mexico_City" });

const methodNames: Record<string, string> = { cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia", other: "Otro" };

function fileName(data: CreditStatementData, index: number, total: number) {
  const folio = (data.folios[0] || "credito").replace(/[^a-zA-Z0-9_-]/g, "-");
  const number = total > 1 ? "-parte-" + String(index + 1).padStart(2, "0") + "-de-" + String(total).padStart(2, "0") : "";
  return "Scarlett-Boutique-Estado-Credito-" + folio + number + ".png";
}

function waitForImage(img: HTMLImageElement): Promise<void> {
  if (img.complete) return img.naturalWidth > 0 ? Promise.resolve() : Promise.reject(new Error("El logo configurado no pudo cargarse."));
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("El logotipo tardó demasiado en cargar."));
    }, 14000);
    function cleanup() {
      window.clearTimeout(timeout);
      img.removeEventListener("load", loaded);
      img.removeEventListener("error", failed);
    }
    function loaded() {
      cleanup();
      img.naturalWidth ? resolve() : reject(new Error("El logotipo no tiene resolución válida."));
    }
    function failed() {
      cleanup();
      reject(new Error("No se pudo cargar el logotipo original. Revisa Configuración."));
    }
    img.addEventListener("load", loaded, { once: true });
    img.addEventListener("error", failed, { once: true });
  });
}

export function CreditStatementShareButton({ customerId, creditId, className,
  label = "Compartir estado de cuenta" }: Props) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" onClick={() => setOpen(true)}
      className={className || "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#B69A67]/40 bg-[#B69A67]/10 px-3 py-2 text-xs font-semibold text-[#8C7049] hover:bg-[#B69A67]/20"}>
      <ImageIcon className="h-4 w-4 shrink-0" /> {label}
    </button>
    {open && <CreditStatementModal customerId={customerId} creditId={creditId} onClose={() => setOpen(false)} />}
  </>;
}

function CreditStatementModal({ customerId, creditId, onClose }: {
  customerId: string; creditId?: string; onClose: () => void;
}) {
  const sourceRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<CreditStatementData | null>(null);
  const [images, setImages] = useState<ReadyPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const pages = useMemo(() => data ? paginateCreditStatement(data) : [], [data]);

  useEffect(() => () => {
    for (const file of images) URL.revokeObjectURL(file.url);
  }, [images]);

  useEffect(() => {
    let cancelled = false;
    getCustomerCreditStatement(customerId, creditId).then((result) => {
      if (cancelled) return;
      if (result.error || !result.data) {
        setData(null);
        setError(result.error || "No se pudo consultar el estado de cuenta.");
      } else {
        setData(result.data);
        setError("");
      }
    }).catch(() => {
      if (!cancelled) setError("No fue posible consultar la información actualizada.");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [customerId, creditId, revision]);

  useEffect(() => {
    if (!data || !sourceRef.current || !pages.length) return;
    const source = sourceRef.current;
    let cancelled = false;
    setRendering(true);
    setImages([]);
    setProgress("");
    setNotice("");

    async function build() {
      await document.fonts.ready;
      const logos = Array.from(source.querySelectorAll("img"));
      await Promise.all(logos.map(waitForImage));
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const elements = Array.from(source.querySelectorAll<HTMLDivElement>("[data-credit-export-page]"));
      if (elements.length !== pages.length) throw new Error("No fue posible preparar todas las páginas.");
      const results: ReadyPage[] = [];

      try {
        for (let i = 0; i < elements.length; i++) {
          if (cancelled) return;
          setProgress("Generando imagen " + (i + 1) + " de " + elements.length + " en alta resolución…");
          const element = elements[i];
          const height = element.offsetHeight;
          // Páginas cortas y escala fija: la cantidad de artículos ya no reduce la calidad.
          // Safari móvil tiene límites de píxeles por canvas; cada página usa su propio canvas.
          const scale = Math.min(HIGH_QUALITY_SCALE, Math.sqrt(14500000 / (PAGE_WIDTH * Math.max(height, 1))));
          const canvas = await html2canvas(element, {
            scale: Math.max(2.5, scale),
            backgroundColor: "#ffffff",
            useCORS: true,
            allowTaint: false,
            logging: false,
            imageTimeout: 14000,
            scrollX: 0,
            scrollY: -window.scrollY,
            windowWidth: Math.max(window.innerWidth, PAGE_WIDTH),
            onclone: (clonedDocument) => {
              const root = clonedDocument.getElementById("credit-png-export-root");
              if (root) {
                root.style.left = "0px";
                root.style.top = "0px";
                root.style.opacity = "1";
                root.style.zIndex = "1";
              }
            },
          });
          const width = canvas.width;
          const outputHeight = canvas.height;
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
          canvas.width = 0;
          canvas.height = 0;
          if (!blob || blob.size === 0) throw new Error("El navegador no pudo exportar la página " + (i + 1) + ".");
          if (cancelled) return;
          results.push({ blob, url: URL.createObjectURL(blob), width, height: outputHeight });
        }
        if (!cancelled) setImages(results);
      } finally {
        if (cancelled || results.length !== elements.length) {
          results.forEach((result) => URL.revokeObjectURL(result.url));
        }
      }
    }

    build().catch((cause) => {
      if (!cancelled) {
        setError(cause instanceof Error ? cause.message : "No fue posible generar el comprobante.");
        setProgress("");
      }
    }).finally(() => { if (!cancelled) { setRendering(false); setProgress(""); } });
    return () => { cancelled = true; };
  }, [data, pages]);

  function refresh() {
    setLoading(true);
    setData(null);
    setImages([]);
    setError("");
    setNotice("");
    setRevision((n) => n + 1);
  }

  function downloadPage(index: number) {
    const page = images[index];
    if (!page || !data) return;
    const anchor = document.createElement("a");
    anchor.href = page.url;
    anchor.download = fileName(data, index, images.length);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  function sharePage(index: number) {
    if (!data || !images[index]) return;
    const page = images[index];
    const file = new File([page.blob], fileName(data, index, images.length), { type: "image/png" });
    if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
      void navigator.share({ files: [file], title: "Estado de cuenta Scarlett Boutique",
        text: "Estado de cuenta de crédito · Parte " + (index + 1) + " de " + images.length })
        .catch((cause: unknown) => {
          if (cause instanceof Error && cause.name === "AbortError") return;
          setError("No se pudo compartir la página. Puedes descargar su PNG y adjuntarlo desde WhatsApp.");
        });
    } else {
      downloadPage(index);
      setNotice("Descargaste la parte " + (index + 1) + ". Adjúntala desde Archivos en WhatsApp para conservar la calidad.");
    }
  }

  function shareAll() {
    if (!data || images.length === 0) return;
    setNotice("");
    const files = images.map((page, i) => new File([page.blob], fileName(data, i, images.length), { type: "image/png" }));
    if (typeof navigator.share === "function" && navigator.canShare?.({ files })) {
      // El PNG ya está generado. navigator.share se llama durante el mismo clic
      // para conservar la activación de usuario exigida por Safari/iPhone.
      void navigator.share({ files, title: "Estado de cuenta Scarlett Boutique",
        text: "Estado de cuenta de crédito actualizado" }).catch((cause: unknown) => {
          if (cause instanceof Error && cause.name === "AbortError") return;
          setError("El sistema no pudo compartir todos los archivos. Envíalos por separado desde los botones de cada página.");
        });
    } else if (images.length === 1) {
      downloadPage(0);
      setNotice("PNG descargado. En Mac puedes adjuntarlo a WhatsApp como documento para conservar su calidad.");
    } else {
      setNotice("Este navegador no permite compartir todos los archivos juntos. Usa «Compartir esta página» en cada imagen, o descárgalas individualmente.");
    }
  }

  const ready = !loading && !rendering && Boolean(data) && images.length === pages.length && images.length > 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#292725]/60 p-2 backdrop-blur-[2px] sm:p-5" onClick={onClose}>
      <div className="flex max-h-[97dvh] w-full max-w-[680px] flex-col overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#F8F6F2] shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E8DFD3] px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-[family-name:var(--font-playfair)] text-lg font-semibold text-[#292725]">Estado de cuenta de crédito</h2>
            <p className="text-xs text-[#82786E]">Imágenes PNG premium · iPhone, Mac y demás dispositivos</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={refresh} disabled={loading || rendering} title="Actualizar saldo"
              aria-label="Actualizar estado de cuenta" className="rounded-lg p-2 text-[#82786E] hover:bg-[#E8DFD3] disabled:opacity-40"><RefreshCw className="h-4 w-4" /></button>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 text-[#292725] hover:bg-[#E8DFD3]"><X className="h-5 w-5" /></button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
          {(loading || rendering) && <div className="flex items-center justify-center gap-2 rounded-lg bg-white px-3 py-8 text-center text-xs text-[#82786E]">
            <Loader2 className="h-4 w-4 animate-spin" /> {progress || (loading ? "Consultando importes y abonos…" : "Preparando imágenes de máxima calidad…")}
          </div>}
          {ready && (
            <div className="space-y-5">
              <p className="text-center text-xs font-medium text-[#82786E]">
                {images.length === 1 ? "1 imagen de alta resolución" : images.length + " imágenes de alta resolución, en orden"}
              </p>
              {images.map((page, index) => (
                <div key={page.url} className="overflow-hidden rounded-xl border border-[#E8DFD3] bg-white shadow-sm">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E8DFD3] bg-[#FAF8F5] px-3 py-2 text-[11px] font-medium text-[#756B60]">
                    <span>Imagen {index + 1} de {images.length}</span>
                    <span>{page.width} × {page.height} px</span>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={page.url} loading="lazy" decoding="async" alt={"Vista previa de la parte " + (index + 1) + " del estado de cuenta"} className="block h-auto w-full" />
                  <div className="flex flex-wrap gap-2 p-3">
                    <button type="button" onClick={() => sharePage(index)}
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#B69A67] px-3 text-xs font-semibold text-white hover:bg-[#A88A5A]">
                      <Share2 className="h-4 w-4" /> Compartir esta página
                    </button>
                    <button type="button" onClick={() => downloadPage(index)}
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-[#D9CCB8] px-3 text-xs font-semibold text-[#292725] hover:bg-[#F0EBE3]">
                      <Download className="h-4 w-4" /> Descargar PNG
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-[#E8DFD3] bg-[#F8F6F2] p-3 sm:px-5 sm:py-4">
          {error && <p role="alert" className="mb-2 rounded-lg bg-[#C67B5C]/10 px-3 py-2 text-xs text-[#A34E3B]">{error}</p>}
          {notice && <p role="status" className="mb-2 rounded-lg bg-[#B69A67]/10 px-3 py-2 text-xs text-[#8C7049]">{notice}</p>}
          <button type="button" disabled={!ready} onClick={shareAll}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#B69A67] px-3 text-sm font-semibold text-white hover:bg-[#A88A5A] disabled:cursor-not-allowed disabled:opacity-45">
            <Share2 className="h-4 w-4" /> {images.length > 1 ? "Compartir las " + images.length + " imágenes" : "Compartir imagen por WhatsApp"}
          </button>
          <p className="mt-2 text-center text-[11px] leading-relaxed text-[#82786E]">
            En iPhone selecciona WhatsApp en el menú de compartir. Para evitar la compresión de WhatsApp, envía los PNG como documento/archivo. En Mac puedes descargar cada página.
          </p>
        </div>
      </div>

      {/* Elementos reales a tamaño de impresión: nunca se capturan las miniaturas
          ni se usa una imagen larga cuya escala caiga en Safari. */}
      {data && (
        <div id="credit-png-export-root" ref={sourceRef}
          style={{ position: "fixed", top: 0, left: -10000, width: PAGE_WIDTH, zIndex: -1, pointerEvents: "none" }}
          aria-hidden="true">
          {pages.map((page, index) => (
            <CreditExportPage key={index} statement={data} page={page} index={index} totalPages={pages.length} />
          ))}
        </div>
      )}
    </div>
  );
}

function Row({ label, amount, emphasized = false }: { label: string; amount: number; emphasized?: boolean }) {
  return <div className="flex items-baseline justify-between gap-4 py-2 text-[16px]">
    <span style={{ color: emphasized ? "#292725" : "#756B60", fontWeight: emphasized ? 700 : 400 }}>{label}</span>
    <span className="shrink-0 font-bold tabular-nums">{money(amount)}</span>
  </div>;
}

function CreditExportPage({ statement: s, page, index, totalPages }: {
  statement: CreditStatementData; page: CreditStatementPage; index: number; totalPages: number;
}) {
  const first = index === 0;
  return (
    <div data-credit-export-page="true"
      style={{ width: PAGE_WIDTH, minHeight: 1040, padding: "0 52px 35px", background: "#ffffff",
        color: "#292725", fontFamily: "Arial, Helvetica, sans-serif", boxSizing: "border-box",
        overflowWrap: "anywhere", margin: "0 0 10px" }}>
      <div style={{ height: 8, background: "#B69A67", margin: "0 -52px 36px" }} />
      <header style={{ textAlign: "center" }}>
        {s.settings.ticket_show_logo && s.settings.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.settings.logo_url} crossOrigin="anonymous" alt="Logo Scarlett Boutique"
            style={{ display: "block", maxWidth: 210, maxHeight: 120, width: "auto", height: "auto", margin: "0 auto 14px", objectFit: "contain" }} />
        )}
        <h3 style={{ fontSize: 31, fontFamily: "Georgia, serif", fontWeight: 700, lineHeight: 1.15, margin: 0 }}>
          {s.settings.business_name}
        </h3>
        {first && s.settings.tagline && <p style={{ margin: "9px 0 0", color: "#9A7F59", fontSize: 14, fontWeight: 600 }}>{s.settings.tagline}</p>}
        <p style={{ margin: "16px 0 5px", fontSize: 17, fontWeight: 700, letterSpacing: "0.09em", color: "#9A7F59" }}>
          ESTADO DE CUENTA DE CRÉDITO
        </p>
        <p style={{ margin: "0", color: "#82786E", fontSize: 14 }}>
          {s.scope === "paid" ? "LIQUIDADO" : "ACTIVO"} · Página {index + 1} de {totalPages}
        </p>
      </header>

      {first ? (
        <div style={{ marginTop: 27, padding: "20px 24px", background: "#FAF8F5", border: "1px solid #E8DFD3", borderRadius: 10 }}>
          <div style={{ color: "#9A7F59", fontWeight: 700, fontSize: 13, letterSpacing: "0.1em" }}>CLIENTA</div>
          <p style={{ margin: "9px 0", fontSize: 23, lineHeight: 1.2, fontWeight: 700 }}>{s.customer.full_name}</p>
          {s.customer.phone && <p style={{ margin: "0 0 10px", fontSize: 15, color: "#756B60" }}>Tel. {s.customer.phone}</p>}
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, color: "#756B60" }}>
            <span>Emisión: {dateTime(s.issued_at)}</span>
            <span>Apertura: {date(s.opened_at)}</span>
          </div>
          <p style={{ margin: "12px 0 0", fontSize: 14, color: "#756B60" }}>Vencimiento: {s.due_date ? date(s.due_date) : "Sin fecha"}</p>
        </div>
      ) : (
        <div style={{ marginTop: 22, padding: "14px 17px", background: "#FAF8F5", fontSize: 17, fontWeight: 700 }}>
          {s.customer.full_name} <span style={{ color: "#82786E", fontSize: 14, fontWeight: 400 }}>· Continuación</span>
        </div>
      )}

      {page.items.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid #DACAB4", paddingBottom: 12, alignItems: "center" }}>
            <h4 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>PRODUCTOS REGISTRADOS</h4>
            <span style={{ fontSize: 14, color: "#82786E" }}>{page.items.reduce((n, item) => n + item.quantity, 0)} pieza(s)</span>
          </div>
          {page.items.map((item) => (
            <div key={item.id} style={{ padding: "17px 0", borderBottom: "1px solid #E8DFD3" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 24 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <p style={{ margin: 0, fontSize: 18, lineHeight: 1.32, fontWeight: 700 }}>{item.product_name}</p>
                  {item.variant_description && <p style={{ margin: "7px 0 0", color: "#756B60", fontSize: 15 }}>{item.variant_description}</p>}
                  <p style={{ margin: "7px 0 0", color: "#756B60", fontSize: 14 }}>Fecha: {date(item.created_at)}</p>
                  <p style={{ margin: "7px 0 0", color: "#756B60", fontSize: 15 }}>{item.quantity} × {money(item.unit_price)} c/u</p>
                </div>
                <p style={{ margin: 0, flexShrink: 0, fontWeight: 700, fontSize: 18 }}>{money(item.line_total)}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {page.payments.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <h4 style={{ borderBottom: "2px solid #DACAB4", paddingBottom: 12, fontWeight: 700, fontSize: 18, margin: "0 0 10px" }}>HISTORIAL DE ABONOS</h4>
          {page.payments.map((payment) => (
            <div key={payment.id} style={{ display: "flex", justifyContent: "space-between", gap: 22, padding: "13px 0", borderBottom: "1px solid #E8DFD3" }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 600 }}>{dateTime(payment.created_at)}</div>
                <p style={{ margin: "5px 0 0", color: "#756B60", fontSize: 14 }}>
                  {methodNames[payment.method] || "Otro"}
                  {payment.reference ? " · Ref. " + payment.reference : ""}
                </p>
              </div>
              <strong style={{ fontSize: 18, flexShrink: 0 }}>{money(payment.amount)}</strong>
            </div>
          ))}
        </section>
      )}

      {page.summary && (
        <section style={{ marginTop: 29 }}>
          <h4 style={{ borderBottom: "2px solid #DACAB4", paddingBottom: 12, fontSize: 18, fontWeight: 700, margin: 0 }}>RESUMEN GENERAL DE LA CUENTA</h4>
          <div style={{ marginTop: 12 }}>
            <Row label="Subtotal" amount={s.subtotal} />
            {s.discount > 0 && <Row label="Descuentos" amount={-s.discount} />}
            <Row label="Total de compras" amount={s.total} emphasized />
            <div style={{ height: 1, background: "#E8DFD3", margin: "10px 0" }} />
            <Row label="Anticipos iniciales" amount={s.deposit} />
            <Row label="Abonos posteriores" amount={Math.max(0, s.paid - s.deposit)} />
            <Row label="Total abonado" amount={s.paid} emphasized />
          </div>
          <div style={{ marginTop: 24, padding: "24px 28px", background: "#F0EBE3", borderLeft: "6px solid #B69A67" }}>
            <p style={{ color: "#756B60", margin: 0, fontSize: 15, fontWeight: 700, letterSpacing: "0.1em" }}>SALDO PENDIENTE</p>
            <p style={{ margin: "9px 0 0", fontSize: 37, fontWeight: 700, lineHeight: 1.1 }}>{money(s.balance)}</p>
            <p style={{ color: "#756B60", margin: "8px 0 0", fontSize: 14 }}>{s.balance <= 0 ? "Cuenta liquidada" : "Saldo global actualizado"}</p>
          </div>
        </section>
      )}

      <footer style={{ marginTop: 34, borderTop: "1px solid #DACAB4", paddingTop: 14, textAlign: "center", color: "#82786E", fontSize: 13 }}>
        {index === totalPages - 1 && s.settings.whatsapp_phone && <div>WhatsApp: {s.settings.whatsapp_phone}</div>}
        <div style={{ marginTop: 5 }}>Estado de cuenta informativo · Scarlett Boutique</div>
        <div style={{ marginTop: 5 }}>Los importes corresponden a la fecha de emisión. Página {index + 1} de {totalPages}.</div>
        {index === totalPages - 1 && <div style={{ marginTop: 5 }}>El historial de abonos puede incluir los anticipos iniciales.</div>}
      </footer>
    </div>
  );
}
