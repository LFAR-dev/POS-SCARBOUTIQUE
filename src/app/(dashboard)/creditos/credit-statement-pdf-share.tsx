"use client";

import { useEffect, useState } from "react";
import { Download, ExternalLink, FileText, Image as ImageIcon, Loader2, RefreshCw, Share2, X } from "lucide-react";
import { getCustomerCreditStatement } from "./actions";
import { createVectorCreditPdf } from "./credit-statement-vector-pdf";
import { CreditStatementImageModal } from "./credit-statement-highres";
import type { CreditStatementData } from "./credit-statement-types";

type Props = {
  customerId: string;
  creditId?: string;
  className?: string;
  label?: string;
};

function fileName(data: CreditStatementData) {
  const folio = (data.folios[0] || "cuenta").replace(/[^a-zA-Z0-9_-]/g, "-");
  return "Scarlett-Estado-Credito-" + folio + ".pdf";
}

function downloadBlob(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function CreditStatementShareButton({
  customerId,
  creditId,
  className,
  label = "Compartir estado de cuenta",
}: Props) {
  const [open, setOpen] = useState(false);
  const [imagesOpen, setImagesOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={className || "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#B69A67]/40 bg-[#B69A67]/10 px-3 py-2 text-xs font-semibold text-[#8C7049] hover:bg-[#B69A67]/20"}>
        <FileText className="h-4 w-4 shrink-0" />
        {label}
      </button>
      {open && (
        <CreditStatementPdfModal
          customerId={customerId} creditId={creditId}
          onClose={() => setOpen(false)}
          onImages={() => { setOpen(false); setImagesOpen(true); }}
        />
      )}
      {imagesOpen && (
        <CreditStatementImageModal
          customerId={customerId} creditId={creditId}
          onClose={() => setImagesOpen(false)}
        />
      )}
    </>
  );
}

function CreditStatementPdfModal({
  customerId, creditId, onClose, onImages,
}: {
  customerId: string;
  creditId?: string;
  onClose: () => void;
  onImages: () => void;
}) {
  const [data, setData] = useState<CreditStatementData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pages, setPages] = useState(0);
  const [hasLogo, setHasLogo] = useState(true);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    getCustomerCreditStatement(customerId, creditId)
      .then((r) => {
        if (cancelled) return;
        if (!r.data || r.error) {
          setError(r.error || "No fue posible consultar la cuenta.");
          setData(null);
        } else {
          setData(r.data);
          setError("");
        }
      })
      .catch(() => {
        if (!cancelled) setError("No se pudo consultar el estado de cuenta.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [customerId, creditId, revision]);

  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    let url: string | null = null;
    setPdfBusy(true);
    setPdf(null);
    setPdfUrl(null);
    setNotice("");

    void createVectorCreditPdf(data)
      .then((result) => {
        if (cancelled) return;
        url = URL.createObjectURL(result.blob);
        setPdf(result.blob);
        setPdfUrl(url);
        setPages(result.pages);
        setHasLogo(result.hasLogo);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error
          ? cause.message : "No se pudo generar el documento PDF.");
      })
      .finally(() => { if (!cancelled) setPdfBusy(false); });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data]);

  function refresh() {
    setLoading(true);
    setData(null);
    setPdf(null);
    setPdfUrl(null);
    setError("");
    setNotice("");
    setRevision((r) => r + 1);
  }

  function download() {
    if (pdf && data) downloadBlob(pdf, fileName(data));
  }

  function openPdf() {
    if (!pdfUrl) return;
    // Un gesto explícito permite abrir el visor nativo del navegador en iPhone
    // y Vista Previa/visor integrado en Mac, sin descargar primero el archivo.
    const tab = window.open(pdfUrl, "_blank");
    if (!tab) {
      setNotice("El navegador bloqueó la nueva pestaña. Descarga el PDF y ábrelo desde Archivos.");
    }
  }

  function share() {
    if (!pdf || !data) return;
    setError("");
    setNotice("");
    const file = new File([pdf], fileName(data), { type: "application/pdf" });
    if (typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })) {
      // Sin await antes del menú del sistema: es obligatorio para Safari iOS.
      void navigator.share({
        files: [file],
        title: "Estado de cuenta de crédito - Scarlett Boutique",
        text: "Estado de cuenta actualizado de " + data.settings.business_name,
      }).catch((cause: unknown) => {
        if (cause instanceof Error && cause.name === "AbortError") return;
        setError("No se pudo abrir el menú de compartir. Descarga el PDF y adjúntalo como documento en WhatsApp.");
      });
    } else {
      download();
      setNotice("El PDF se descargó. En WhatsApp adjúntalo desde Archivos o Documentos para conservar su calidad.");
    }
  }

  const ready = Boolean(data && pdf && pdfUrl && !loading && !pdfBusy);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#292725]/60 p-2 backdrop-blur-sm sm:p-5"
      onClick={onClose}>
      <div className="flex max-h-[97dvh] w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#F8F6F2] shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E8DFD3] p-3 sm:px-5">
          <div className="min-w-0">
            <h2 className="font-[family-name:var(--font-playfair)] text-lg font-semibold text-[#292725]">
              Estado de cuenta de crédito
            </h2>
            <p className="mt-0.5 text-xs text-[#82786E]">
              PDF nítido y multipágina · Compatible con iPhone, Mac y Android
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button type="button" onClick={refresh} disabled={loading || pdfBusy}
              aria-label="Actualizar estado de cuenta" title="Actualizar saldo"
              className="rounded-lg p-2 text-[#82786E] hover:bg-[#E8DFD3] disabled:opacity-40">
              <RefreshCw className="h-4 w-4" />
            </button>
            <button type="button" aria-label="Cerrar" onClick={onClose}
              className="rounded-lg p-2 text-[#292725] hover:bg-[#E8DFD3]">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
          {(loading || pdfBusy) && (
            <div role="status" className="py-16 text-center text-sm text-[#82786E]">
              <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin" />
              {loading ? "Consultando movimientos actualizados..." : "Preparando estado de cuenta con texto nítido..."}
            </div>
          )}
          {ready && pdfUrl && (
            <>
              <div className="rounded-xl border border-[#E8DFD3] bg-white p-3 text-center shadow-sm sm:p-4">
                <FileText className="mx-auto mb-2 h-8 w-8 text-[#B69A67]" />
                <p className="font-[family-name:var(--font-playfair)] text-base font-semibold text-[#292725]">
                  Documento listo para compartir
                </p>
                <p className="mt-1 text-xs text-[#82786E]">
                  {pages} {pages === 1 ? "página" : "páginas"} · {Math.max(1, Math.round((pdf?.size || 0) / 1024))} KB
                </p>
                <p className="mx-auto mt-3 max-w-[450px] text-xs leading-relaxed text-[#786D62]">
                  Contiene nombre de la clienta, productos y fechas, desglose de pagos
                  y saldo pendiente. Puedes ampliar las letras sin que pierdan nitidez.
                </p>
              </div>
              {/* PDF embebido para Mac/escritorio. En iPhone el botón "Ver PDF"
                  abre el visor nativo y evita las limitaciones del iframe de Safari. */}
              <div className="mt-3 hidden overflow-hidden rounded-xl border border-[#E8DFD3] bg-white sm:block">
                <iframe src={pdfUrl + "#toolbar=0"} title="Vista previa del estado de cuenta"
                  className="h-[47vh] min-h-[280px] w-full" />
              </div>
              {!hasLogo && data?.settings.ticket_show_logo && data.settings.logo_url && (
                <p className="mt-3 text-xs text-[#A34E3B]">
                  El logotipo no pudo incorporarse. El PDF conserva el nombre del negocio y los importes.
                  Revisa la imagen del logo en Configuración antes de enviarlo.
                </p>
              )}
            </>
          )}
        </div>

        <div className="shrink-0 border-t border-[#E8DFD3] p-3 sm:px-5 sm:py-4">
          {error && <p role="alert" className="mb-2 rounded-lg bg-[#C67B5C]/10 p-2.5 text-xs text-[#A34E3B]">{error}</p>}
          {notice && <p role="status" className="mb-2 rounded-lg bg-[#B69A67]/10 p-2.5 text-xs text-[#756143]">{notice}</p>}
          <div className="grid grid-cols-3 gap-2">
            <button type="button" disabled={!ready} onClick={openPdf}
              className="inline-flex min-h-12 items-center justify-center gap-1 rounded-lg border border-[#D9CCB8] bg-white px-1 text-[11px] font-semibold text-[#292725] disabled:opacity-40 sm:text-xs">
              <ExternalLink className="h-4 w-4 shrink-0" /> Ver PDF
            </button>
            <button type="button" disabled={!ready} onClick={download}
              className="inline-flex min-h-12 items-center justify-center gap-1 rounded-lg border border-[#D9CCB8] bg-white px-1 text-[11px] font-semibold text-[#292725] disabled:opacity-40 sm:text-xs">
              <Download className="h-4 w-4 shrink-0" /> Descargar
            </button>
            <button type="button" disabled={!ready} onClick={share}
              className="inline-flex min-h-12 items-center justify-center gap-1 rounded-lg bg-[#B69A67] px-1 text-[11px] font-semibold text-white disabled:opacity-40 sm:text-xs">
              <Share2 className="h-4 w-4 shrink-0" /> Compartir PDF
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-[10px] leading-relaxed text-[#82786E]">
              En iPhone selecciona WhatsApp y envía el archivo como documento.
              En Mac puedes compartirlo o adjuntarlo desde Descargas.
            </p>
            <button type="button" onClick={onImages}
              className="flex shrink-0 items-center gap-1 rounded-md px-2 py-2 text-[11px] font-medium text-[#8C7049] underline underline-offset-2 hover:bg-[#E8DFD3]">
              <ImageIcon className="h-3.5 w-3.5" /> PNG opcional
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
